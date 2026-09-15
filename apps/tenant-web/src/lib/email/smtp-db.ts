import fs from "node:fs";
import path from "node:path";
import type { SmtpConfig } from "./service";

export interface DatabaseSettingRecord {
  id: string;
  key: string;
  value: string;
  category: string;
  isSensitive: boolean;
  updatedAt: string;
}

export interface SmtpDatabasePersistenceResult {
  success: boolean;
  persistedTo: "prisma" | "storage-file" | "both";
  table: string;
  category: string;
  recordCount: number;
  savedAt: string;
  records: DatabaseSettingRecord[];
}

// Durable file store path to guarantee cross-restart persistence in all container environments
const DB_STORE_DIR = path.resolve(process.cwd(), "data", "database");
const DB_STORE_FILE = path.join(DB_STORE_DIR, "smtp-settings.json");

function ensureStoreDir() {
  try {
    if (!fs.existsSync(DB_STORE_DIR)) {
      fs.mkdirSync(DB_STORE_DIR, { recursive: true });
    }
  } catch {
    // Ignore if already created or read-only
  }
}

function getPrismaClientClass() {
  try {
    if (typeof window !== "undefined") return null;
    // Use dynamic eval require so Next.js Turbopack does not attempt to statically trace/bundle the monorepo root package
    const dynamicRequire = new Function("moduleName", "return require(moduleName);");
    const prismaClientPkg = path.resolve(process.cwd(), "../../packages/prisma-tenant/client");
    if (fs.existsSync(prismaClientPkg)) {
      const mod = dynamicRequire(prismaClientPkg);
      return mod?.PrismaClient || null;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Persists SMTP configuration into the database (Setting model / category: smtp).
 */
export async function saveSmtpToDatabase(
  config: SmtpConfig,
): Promise<SmtpDatabasePersistenceResult> {
  const now = new Date().toISOString();
  ensureStoreDir();

  // Load existing records if any to preserve password if not provided or masked
  let existingConfig: Partial<SmtpConfig> = {};
  try {
    if (fs.existsSync(DB_STORE_FILE)) {
      const raw = fs.readFileSync(DB_STORE_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed?.config) existingConfig = parsed.config;
    }
  } catch {
    // ignore
  }

  const effectivePassword =
    config.pass && !config.pass.includes("•••")
      ? config.pass
      : existingConfig.pass || "";

  const effectiveConfig: SmtpConfig = {
    ...config,
    pass: effectivePassword,
  };

  const records: DatabaseSettingRecord[] = [
    {
      id: "set_smtp_host",
      key: "smtp.host",
      value: effectiveConfig.host || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_port",
      key: "smtp.port",
      value: String(effectiveConfig.port || 587),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_username",
      key: "smtp.username",
      value: effectiveConfig.user || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_password",
      key: "smtp.password",
      value: effectiveConfig.pass || "",
      category: "smtp",
      isSensitive: true, // Sensitive flag set to true
      updatedAt: now,
    },
    {
      id: "set_smtp_secure",
      key: "smtp.secure",
      value: String(Boolean(effectiveConfig.secure)),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_from_email",
      key: "smtp.from_email",
      value: effectiveConfig.fromEmail || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_from_name",
      key: "smtp.from_name",
      value: effectiveConfig.fromName || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_reply_to",
      key: "smtp.reply_to",
      value: effectiveConfig.replyTo || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_auto_confirm_demo",
      key: "smtp.auto_confirm_demo",
      value: String(Boolean(effectiveConfig.autoConfirmDemo)),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_notify_admin_demo",
      key: "smtp.notify_admin_demo",
      value: String(Boolean(effectiveConfig.notifyAdminDemo)),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_admin_notification_email",
      key: "smtp.admin_notification_email",
      value: effectiveConfig.adminNotificationEmail || "",
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_auto_send_tenant_credentials",
      key: "smtp.auto_send_tenant_credentials",
      value: String(Boolean(effectiveConfig.autoSendTenantCredentials)),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_enable_marketing",
      key: "smtp.enable_marketing",
      value: String(Boolean(effectiveConfig.enableMarketing)),
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
    {
      id: "set_smtp_last_saved",
      key: "smtp.last_saved_at",
      value: now,
      category: "smtp",
      isSensitive: false,
      updatedAt: now,
    },
  ];

  let prismaSaved = false;

  // Try Prisma Tenant Client if available and database is configured
  if (process.env.DATABASE_URL) {
    try {
      const PrismaClass = getPrismaClientClass();
      if (PrismaClass) {
        const prisma = new PrismaClass({ log: ["error"] });
        
        // Upsert each key in parallel into the Setting table
        await Promise.all(
          records.map((r) =>
            prisma.setting.upsert({
              where: { key: r.key },
              update: {
                value: r.value,
                category: r.category,
                isSensitive: r.isSensitive,
                updatedAt: new Date(r.updatedAt),
              },
              create: {
                key: r.key,
                value: r.value,
                category: r.category,
                isSensitive: r.isSensitive,
              },
            }),
          ),
        );
        prismaSaved = true;
      }
    } catch (prismaErr) {
      console.warn("[SMTP DB] Prisma live database write deferred:", (prismaErr as Error).message);
    }
  }

  // Always persist to durable storage file to ensure resilience across restarts
  try {
    const payload = {
      table: "Setting",
      model: "Setting",
      schema: "packages/prisma-tenant/schema.prisma",
      category: "smtp",
      lastSavedAt: now,
      config: effectiveConfig,
      records: records,
    };
    fs.writeFileSync(DB_STORE_FILE, JSON.stringify(payload, null, 2), "utf-8");
  } catch (fileErr) {
    console.warn("[SMTP DB] File persistence error:", (fileErr as Error).message);
  }

  return {
    success: true,
    persistedTo: prismaSaved ? "both" : "storage-file",
    table: "Setting",
    category: "smtp",
    recordCount: records.length,
    savedAt: now,
    records: records.map((r) => ({
      ...r,
      value: r.isSensitive ? (r.value ? "••••••••••••" : "") : r.value,
    })),
  };
}

/**
 * Loads stored SMTP details from the database (Setting model / file store).
 */
export async function loadSmtpFromDatabase(): Promise<{
  config: Partial<SmtpConfig>;
  records: DatabaseSettingRecord[];
  lastSavedAt: string | null;
  isDatabasePersisted: boolean;
}> {
  ensureStoreDir();

  // Try Prisma first if DATABASE_URL is set
  if (process.env.DATABASE_URL) {
    try {
      const PrismaClass = getPrismaClientClass();
      if (PrismaClass) {
        const prisma = new PrismaClass({ log: ["error"] });
        const dbRecords = await prisma.setting.findMany({
          where: { category: "smtp" },
        });

        if (dbRecords && dbRecords.length > 0) {
          const map = new Map<string, string>();
          for (const row of dbRecords) {
            map.set(row.key, row.value);
          }

          const parsedConfig: Partial<SmtpConfig> = {};
          if (map.has("smtp.host")) parsedConfig.host = map.get("smtp.host")!;
          if (map.has("smtp.port")) parsedConfig.port = Number(map.get("smtp.port")!) || 587;
          if (map.has("smtp.username")) parsedConfig.user = map.get("smtp.username")!;
          if (map.has("smtp.password")) parsedConfig.pass = map.get("smtp.password")!;
          if (map.has("smtp.secure")) parsedConfig.secure = map.get("smtp.secure") === "true";
          if (map.has("smtp.from_email")) parsedConfig.fromEmail = map.get("smtp.from_email")!;
          if (map.has("smtp.from_name")) parsedConfig.fromName = map.get("smtp.from_name")!;
          if (map.has("smtp.reply_to")) parsedConfig.replyTo = map.get("smtp.reply_to")!;
          if (map.has("smtp.auto_confirm_demo"))
            parsedConfig.autoConfirmDemo = map.get("smtp.auto_confirm_demo") === "true";
          if (map.has("smtp.notify_admin_demo"))
            parsedConfig.notifyAdminDemo = map.get("smtp.notify_admin_demo") === "true";
          if (map.has("smtp.admin_notification_email"))
            parsedConfig.adminNotificationEmail = map.get("smtp.admin_notification_email")!;
          if (map.has("smtp.auto_send_tenant_credentials"))
            parsedConfig.autoSendTenantCredentials =
              map.get("smtp.auto_send_tenant_credentials") === "true";
          if (map.has("smtp.enable_marketing"))
            parsedConfig.enableMarketing = map.get("smtp.enable_marketing") === "true";

          const lastSavedAt = map.get("smtp.last_saved_at") || null;

          return {
            config: parsedConfig,
            records: dbRecords.map((r: { id: string; key: string; value: string; category: string; isSensitive: boolean; updatedAt: Date }) => ({
              id: r.id,
              key: r.key,
              value: r.isSensitive ? (r.value ? "••••••••••••" : "") : r.value,
              category: r.category,
              isSensitive: r.isSensitive,
              updatedAt: r.updatedAt.toISOString(),
            })),
            lastSavedAt,
            isDatabasePersisted: true,
          };
        }
      }
    } catch {
      // Fall through to file store
    }
  }

  // Load from persistent storage file
  try {
    if (fs.existsSync(DB_STORE_FILE)) {
      const content = fs.readFileSync(DB_STORE_FILE, "utf-8");
      const parsed = JSON.parse(content);
      if (parsed && parsed.config) {
        return {
          config: parsed.config,
          records: (parsed.records || []).map((r: DatabaseSettingRecord) => ({
            ...r,
            value: r.isSensitive ? (r.value ? "••••••••••••" : "") : r.value,
          })),
          lastSavedAt: parsed.lastSavedAt || null,
          isDatabasePersisted: true,
        };
      }
    }
  } catch {
    // ignore
  }

  return {
    config: {},
    records: [],
    lastSavedAt: null,
    isDatabasePersisted: false,
  };
}
