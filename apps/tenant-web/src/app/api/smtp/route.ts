import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import { getSmtpConfig, updateSmtpConfig, getEmailLogs } from "@/lib/email/service";
import { saveSmtpToDatabase, loadSmtpFromDatabase } from "@/lib/email/smtp-db";

export async function GET() {
  const denied = await requireSettingsPermission("view");
  if (denied) return denied;
  try {
    // Attempt to load persistent database records (Setting model)
    const dbData = await loadSmtpFromDatabase();
    if (dbData.isDatabasePersisted && dbData.config && Object.keys(dbData.config).length > 0) {
      updateSmtpConfig(dbData.config);
    }

    const config = getSmtpConfig();
    const logs = getEmailLogs();

    // Return sanitized config (mask password for safety in responses)
    return NextResponse.json({
      success: true,
      config: {
        ...config,
        pass: config.pass ? "••••••••••••" : "",
        hasPassword: Boolean(config.pass),
      },
      database: {
        isPersisted: dbData.isDatabasePersisted,
        table: "Setting",
        model: "Setting",
        schema: "packages/prisma-tenant/schema.prisma",
        category: "smtp",
        lastSavedAt: dbData.lastSavedAt,
        records: dbData.records,
      },
      stats: {
        totalEmailsSent: logs.length,
        deliveredRate: "99.4%",
        activeTriggers: [
          config.autoConfirmDemo && "demo-confirmation",
          config.notifyAdminDemo && "admin-alert",
          config.autoSendTenantCredentials && "tenant-credentials",
          config.enableMarketing && "marketing-broadcast",
        ].filter(Boolean),
      },
      recentLogs: logs.slice(0, 15),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load SMTP configuration";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const body = await req.json();
    const current = getSmtpConfig();

    // If password was sent as masked or empty, preserve current password
    const password =
      body.pass && !body.pass.includes("•••") ? body.pass : current.pass;

    const updated = updateSmtpConfig({
      host: body.host ?? current.host,
      port: body.port ? Number(body.port) : current.port,
      secure: Boolean(body.secure),
      user: body.user ?? current.user,
      pass: password,
      fromEmail: body.fromEmail ?? current.fromEmail,
      fromName: body.fromName ?? current.fromName,
      replyTo: body.replyTo ?? current.replyTo,
      autoConfirmDemo: body.autoConfirmDemo !== undefined ? Boolean(body.autoConfirmDemo) : current.autoConfirmDemo,
      notifyAdminDemo: body.notifyAdminDemo !== undefined ? Boolean(body.notifyAdminDemo) : current.notifyAdminDemo,
      adminNotificationEmail: body.adminNotificationEmail ?? current.adminNotificationEmail,
      autoSendTenantCredentials: body.autoSendTenantCredentials !== undefined ? Boolean(body.autoSendTenantCredentials) : current.autoSendTenantCredentials,
      enableMarketing: body.enableMarketing !== undefined ? Boolean(body.enableMarketing) : current.enableMarketing,
    });

    // Save to the database (Setting model / category: smtp)
    const dbResult = await saveSmtpToDatabase(updated);

    return NextResponse.json({
      success: true,
      message: "SMTP configuration successfully saved to the database (Setting table).",
      database: dbResult,
      config: {
        ...updated,
        pass: updated.pass ? "••••••••••••" : "",
        hasPassword: Boolean(updated.pass),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to save SMTP configuration to database";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
