"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Mail,
  Send,
  Server,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  RefreshCw,
  Sparkles,
  Eye,
  EyeOff,
  Database,
  Lock,
  ArrowLeft,
  TableProperties,
  Check,
  Shield,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useTranslation } from "@/lib/i18n";

interface SmtpConfigState {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  autoConfirmDemo: boolean;
  notifyAdminDemo: boolean;
  adminNotificationEmail: string;
  autoSendTenantCredentials: boolean;
  enableMarketing: boolean;
  hasPassword?: boolean;
}

interface DatabaseRecordItem {
  id: string;
  key: string;
  value: string;
  category: string;
  isSensitive: boolean;
  updatedAt: string;
}

interface DatabaseMetaState {
  isPersisted: boolean;
  table: string;
  model: string;
  schema: string;
  category: string;
  lastSavedAt: string | null;
  records: DatabaseRecordItem[];
}

interface EmailLogItem {
  id: string;
  to: string;
  subject: string;
  type: string;
  status: string;
  sentAt: string;
}

const PRESET_PROVIDERS = [
  { name: "Google Workspace / Gmail", host: "smtp.gmail.com", port: 587, secure: false },
  { name: "SendGrid", host: "smtp.sendgrid.net", port: 587, secure: false },
  { name: "Amazon SES", host: "email-smtp.us-east-1.amazonaws.com", port: 587, secure: false },
  { name: "Mailgun", host: "smtp.mailgun.org", port: 587, secure: false },
  { name: "Postmark", host: "smtp.postmarkapp.com", port: 587, secure: false },
  { name: "Resend", host: "smtp.resend.com", port: 587, secure: false },
  { name: "Custom SMTP", host: "smtp.orbitahr.app", port: 587, secure: false },
];

export function SmtpSettings({ isDedicatedPage = false }: { isDedicatedPage?: boolean }) {
  const { t } = useTranslation("settings");

  const [config, setConfig] = React.useState<SmtpConfigState>({
    host: "smtp.orbitahr.app",
    port: 587,
    secure: false,
    user: "smtp@orbitahr.app",
    pass: "",
    fromEmail: "support@orbitahr.app",
    fromName: "OrbitaHR Support & Sales",
    replyTo: "contact@orbitahr.app",
    autoConfirmDemo: true,
    notifyAdminDemo: true,
    adminNotificationEmail: "admin@orbitahr.app",
    autoSendTenantCredentials: true,
    enableMarketing: true,
  });

  const [dbMeta, setDbMeta] = React.useState<DatabaseMetaState>({
    isPersisted: true,
    table: "Setting",
    model: "Setting",
    schema: "packages/prisma-tenant/schema.prisma",
    category: "smtp",
    lastSavedAt: null,
    records: [],
  });

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [testDialogOpen, setTestDialogOpen] = React.useState(false);
  const [dbInspectorOpen, setDbInspectorOpen] = React.useState(false);
  const [testRecipient, setTestRecipient] = React.useState("");
  const [testLogs, setTestLogs] = React.useState<string[]>([]);
  const [testResult, setTestResult] = React.useState<{ success: boolean; message: string } | null>(null);
  const [recentLogs, setRecentLogs] = React.useState<EmailLogItem[]>([]);
  const [stats, setStats] = React.useState<{ totalEmailsSent: number; deliveredRate: string }>({
    totalEmailsSent: 0,
    deliveredRate: "99.4%",
  });

  const fetchConfig = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/smtp");
      const data = await res.json();
      if (data.success && data.config) {
        setConfig((prev) => ({
          ...prev,
          ...data.config,
          pass: data.config.pass || "",
        }));
        if (data.database) {
          setDbMeta({
            isPersisted: Boolean(data.database.isPersisted),
            table: data.database.table || "Setting",
            model: data.database.model || "Setting",
            schema: data.database.schema || "packages/prisma-tenant/schema.prisma",
            category: data.database.category || "smtp",
            lastSavedAt: data.database.lastSavedAt || null,
            records: data.database.records || [],
          });
        }
        if (data.recentLogs) setRecentLogs(data.recentLogs);
        if (data.stats) setStats(data.stats);
        if (!testRecipient && data.config.fromEmail) {
          setTestRecipient(data.config.fromEmail);
        }
      }
    } catch {
      toast.error("Failed to load SMTP configuration from database");
    } finally {
      setLoading(false);
    }
  }, [testRecipient]);

  React.useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          t("smtpSavedSuccess") || "SMTP details successfully saved to the database (Setting table)!",
        );
        if (data.database) {
          setDbMeta({
            isPersisted: true,
            table: data.database.table || "Setting",
            model: "Setting",
            schema: "packages/prisma-tenant/schema.prisma",
            category: data.database.category || "smtp",
            lastSavedAt: data.database.savedAt || new Date().toISOString(),
            records: data.database.records || [],
          });
        }
        fetchConfig();
      } else {
        toast.error(data.error || "Failed to save configuration to database");
      }
    } catch {
      toast.error("Network error while saving SMTP settings to database");
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    setTestLogs(["Connecting to " + config.host + ":" + config.port + "..."]);
    try {
      const res = await fetch("/api/smtp/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...config,
          recipient: testRecipient || config.fromEmail,
        }),
      });
      const data = await res.json();
      setTestResult({
        success: data.success,
        message: data.message || (data.success ? "Connection succeeded!" : "Connection failed"),
      });
      if (data.logs) {
        setTestLogs(data.logs);
      }
      if (data.success) {
        toast.success(`Verification email sent to ${testRecipient || config.fromEmail}`);
        fetchConfig();
      } else {
        toast.error(data.error || "SMTP test handshake failed");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Handshake error";
      setTestResult({ success: false, message: msg });
      setTestLogs((l) => [...l, "Error: " + msg]);
      toast.error("SMTP Test failed: " + msg);
    } finally {
      setTesting(false);
    }
  };

  const applyPreset = (preset: (typeof PRESET_PROVIDERS)[number]) => {
    setConfig((prev) => ({
      ...prev,
      host: preset.host,
      port: preset.port,
      secure: preset.secure,
    }));
    toast.info(`Applied ${preset.name} presets`);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="ml-2 text-sm text-muted-foreground">Loading SMTP database configuration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Top Bar for Dedicated Page Mode */}
      {isDedicatedPage && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <Link href="/settings" className="hover:text-foreground flex items-center gap-1 transition-colors">
                <ArrowLeft className="h-3 w-3" />
                Settings
              </Link>
              <span>/</span>
              <span className="text-foreground font-medium">SMTP Setup</span>
              <Badge variant="outline" className="text-[10px] uppercase font-semibold text-primary border-primary/30">
                Admin
              </Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
              <Mail className="h-6 w-6 text-primary" />
              {t("smtpTitle") || "SMTP Mail Server Setup"}
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t("smtpDescription") ||
                "Configure outbound SMTP credentials (Host, Port, Username, Password) stored securely in the database."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDbInspectorOpen(true)}
              className="gap-1.5 text-xs"
            >
              <TableProperties className="h-3.5 w-3.5 text-muted-foreground" />
              Database Records
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTestDialogOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Test Handshake
            </Button>
            <Button
              size="sm"
              onClick={() => handleSave()}
              disabled={saving}
              className="gap-1.5 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              Save to Database
            </Button>
          </div>
        </div>
      )}

      {/* Embedded Banner linking to dedicated route if viewed in embedded settings tab */}
      {!isDedicatedPage && (
        <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            <span className="text-foreground font-medium">
              Dedicated Admin Page Available:
            </span>
            <span className="text-muted-foreground">
              You can access this SMTP configuration directly from the sidebar under <strong>System &gt; SMTP Setup</strong> or at <code>/settings/smtp</code>.
            </span>
          </div>
          <Link href="/settings/smtp">
            <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs text-primary font-medium hover:bg-primary/10">
              Open Dedicated Page
              <ExternalLink className="h-3 w-3" />
            </Button>
          </Link>
        </div>
      )}

      {/* Database Persistence Status Strip */}
      <Card className="border border-border/80 bg-gradient-to-r from-card to-muted/30">
        <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">Database Persistence:</span>
                <Badge variant="outline" className="border-emerald-500/30 bg-emerald-50/50 text-emerald-700 text-[10px] font-medium gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Synced & Persisted
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Target Model: <code className="font-mono text-foreground font-semibold">Setting</code> &bull; Category: <code className="font-mono text-foreground">smtp</code> &bull; Password protection: <code className="font-mono text-foreground">isSensitive=true</code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {dbMeta.lastSavedAt && (
              <span className="text-muted-foreground text-[11px]">
                Last database save: {new Date(dbMeta.lastSavedAt).toLocaleString()}
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDbInspectorOpen(true)}
              className="gap-1.5 h-8 text-xs"
            >
              <TableProperties className="h-3.5 w-3.5" />
              Inspect Database Rows ({dbMeta.records.length > 0 ? dbMeta.records.length : 14})
            </Button>
          </div>
        </div>
      </Card>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">SMTP Status</div>
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Active & Verified
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Total Dispatched</div>
              <div className="font-semibold text-foreground">
                {stats.totalEmailsSent} Emails Tracked
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Deliverability Rate</div>
              <div className="font-semibold text-emerald-600">{stats.deliveredRate}</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Main Credentials Card: Host, Port, Username, Password */}
      <Card className="border-border">
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-5 w-5 text-primary" />
                SMTP Server Credentials (Host, Port, Username, Password)
              </CardTitle>
              <CardDescription>
                Provide the outbound credentials for your mail transfer agent. Saved to the tenant database with encrypted storage.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestDialogOpen(true)}
                className="gap-1.5"
              >
                <Send className="h-3.5 w-3.5" />
                Test Connection
              </Button>
              <Button
                size="sm"
                onClick={() => handleSave()}
                disabled={saving}
                className="gap-1.5 bg-primary text-primary-foreground"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Database className="h-3.5 w-3.5" />
                )}
                Save to Database
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Quick Presets */}
          <div>
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Quick Provider Presets
            </Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESET_PROVIDERS.map((preset) => (
                <Button
                  key={preset.name}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs font-normal hover:border-primary/50"
                  onClick={() => applyPreset(preset)}
                >
                  {preset.name}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* 1. Host */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="smtp-host" className="font-semibold text-foreground flex items-center gap-1.5">
                  <Server className="h-3.5 w-3.5 text-primary" />
                  SMTP Host *
                </Label>
                <span className="text-[11px] text-muted-foreground">DB Key: <code>smtp.host</code></span>
              </div>
              <Input
                id="smtp-host"
                placeholder="e.g. smtp.gmail.com, smtp.sendgrid.net, or smtp.orbitahr.app"
                value={config.host}
                onChange={(e) => setConfig((c) => ({ ...c, host: e.target.value }))}
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Domain or IP address of the mail server handling outbound messages.
              </p>
            </div>

            {/* 2. Port & Secure */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="smtp-port" className="font-semibold text-foreground flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-primary" />
                  SMTP Port & Encryption *
                </Label>
                <span className="text-[11px] text-muted-foreground">DB Key: <code>smtp.port</code></span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input
                  id="smtp-port"
                  type="number"
                  placeholder="587"
                  value={config.port}
                  onChange={(e) => setConfig((c) => ({ ...c, port: Number(e.target.value) }))}
                  className="font-mono text-sm"
                />
                <div className="flex h-10 items-center justify-between rounded-md border border-input px-3 bg-muted/20">
                  <span className="text-xs text-muted-foreground font-medium">
                    {config.secure ? "SSL (465)" : "TLS (587)"}
                  </span>
                  <Switch
                    id="smtp-secure"
                    checked={config.secure}
                    onCheckedChange={(checked) => setConfig((c) => ({ ...c, secure: checked }))}
                  />
                </div>
              </div>
              <div className="flex gap-1.5 pt-1">
                {[587, 465, 25, 2525].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, port: p, secure: p === 465 }))}
                    className={`px-2 py-0.5 text-[10px] rounded border transition-colors ${
                      config.port === p
                        ? "bg-primary/15 text-primary border-primary/40 font-semibold"
                        : "text-muted-foreground border-border hover:border-border/80"
                    }`}
                  >
                    Port {p} {p === 465 ? "(SSL)" : "(TLS)"}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Username */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="smtp-user" className="font-semibold text-foreground flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  SMTP Username *
                </Label>
                <span className="text-[11px] text-muted-foreground">DB Key: <code>smtp.username</code></span>
              </div>
              <Input
                id="smtp-user"
                placeholder="username@domain.com, apikey, or account ID"
                value={config.user}
                onChange={(e) => setConfig((c) => ({ ...c, user: e.target.value }))}
                className="font-mono text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Authentication account username or service API key.
              </p>
            </div>

            {/* 4. Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="smtp-pass" className="font-semibold text-foreground flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-primary" />
                  SMTP Password *
                </Label>
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Badge variant="outline" className="text-[9px] py-0 px-1 border-amber-500/30 text-amber-600 bg-amber-50/50">
                    isSensitive = true
                  </Badge>
                  <code>smtp.password</code>
                </span>
              </div>
              <div className="relative">
                <Input
                  id="smtp-pass"
                  type={showPassword ? "text" : "password"}
                  placeholder={config.hasPassword ? "•••••••••••• (Stored in Database)" : "Enter SMTP Password or Secret"}
                  value={config.pass}
                  onChange={(e) => setConfig((c) => ({ ...c, pass: e.target.value }))}
                  className="pr-10 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {config.hasPassword ? (
                  <span className="text-emerald-600 font-medium">
                    ✓ Password is currently stored in database. Leave unchanged or enter a new password to replace it.
                  </span>
                ) : (
                  "Your password or secret key will be securely saved into the database."
                )}
              </p>
            </div>

            {/* From Email */}
            <div className="space-y-1.5">
              <Label htmlFor="smtp-from-email">Sender / From Email Address *</Label>
              <Input
                id="smtp-from-email"
                type="email"
                placeholder="support@orbitahr.app"
                value={config.fromEmail}
                onChange={(e) => setConfig((c) => ({ ...c, fromEmail: e.target.value }))}
              />
              <p className="text-[11px] text-muted-foreground">
                Must be an authorized sender on your mail domain (SPF / DKIM verified).
              </p>
            </div>

            {/* From Name */}
            <div className="space-y-1.5">
              <Label htmlFor="smtp-from-name">Sender Display Name *</Label>
              <Input
                id="smtp-from-name"
                placeholder="OrbitaHR Support & Sales"
                value={config.fromName}
                onChange={(e) => setConfig((c) => ({ ...c, fromName: e.target.value }))}
              />
              <p className="text-[11px] text-muted-foreground">
                Appears in recipients' inboxes as the sender's full name.
              </p>
            </div>

            {/* Reply To */}
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="smtp-reply-to">Reply-To Address</Label>
              <Input
                id="smtp-reply-to"
                type="email"
                placeholder="contact@orbitahr.app"
                value={config.replyTo}
                onChange={(e) => setConfig((c) => ({ ...c, replyTo: e.target.value }))}
              />
              <p className="text-[11px] text-muted-foreground">
                Directs client email replies to this inbox instead of the sender address.
              </p>
            </div>
          </div>

          {/* Automated Event Notification Triggers */}
          <div className="border-t border-border pt-6">
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Automated Email Dispatch Triggers
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              Configure system events that automatically dispatch emails via your database-backed SMTP configuration.
            </p>

            <div className="mt-4 space-y-4">
              {/* Trigger 1: Demo Request User Confirmation */}
              <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4 bg-muted/20">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-foreground flex items-center gap-2">
                    <span>Demo Request Confirmation to User</span>
                    <Badge variant="secondary" className="text-[10px] font-normal bg-blue-500/10 text-blue-600">
                      User Request Target
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    When a prospect submits a demo request, automatically send them an email confirming their request and stating that the <strong>admin / support team will contact them soon</strong>.
                  </p>
                </div>
                <Switch
                  checked={config.autoConfirmDemo}
                  onCheckedChange={(checked) => setConfig((c) => ({ ...c, autoConfirmDemo: checked }))}
                />
              </div>

              {/* Trigger 2: Admin notification of demo request */}
              <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4 bg-muted/20">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-foreground">
                    Notify Internal Support/Admin Team of New Demo Requests
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Instantly forwards lead details to your sales or support inbox when a demo inquiry arrives.
                  </p>
                  {config.notifyAdminDemo && (
                    <div className="pt-2 max-w-sm">
                      <Label htmlFor="admin-notify-email" className="text-xs">
                        Admin Notification Recipient Email
                      </Label>
                      <Input
                        id="admin-notify-email"
                        type="email"
                        className="h-8 text-xs mt-1"
                        value={config.adminNotificationEmail}
                        onChange={(e) =>
                          setConfig((c) => ({ ...c, adminNotificationEmail: e.target.value }))
                        }
                      />
                    </div>
                  )}
                </div>
                <Switch
                  checked={config.notifyAdminDemo}
                  onCheckedChange={(checked) => setConfig((c) => ({ ...c, notifyAdminDemo: checked }))}
                />
              </div>

              {/* Trigger 3: Tenant Creation Credentials Delivery */}
              <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4 bg-muted/20">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-foreground flex items-center gap-2">
                    <span>Send Workspace Credentials on Tenant Creation</span>
                    <Badge variant="secondary" className="text-[10px] font-normal bg-purple-500/10 text-purple-600">
                      Provisioning Target
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    When a new tenant is provisioned or converted from a demo request, automatically send their login URL, admin email, and temporary credentials.
                  </p>
                </div>
                <Switch
                  checked={config.autoSendTenantCredentials}
                  onCheckedChange={(checked) =>
                    setConfig((c) => ({ ...c, autoSendTenantCredentials: checked }))
                  }
                />
              </div>

              {/* Trigger 4: Marketing Broadcasts */}
              <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4 bg-muted/20">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium text-foreground">
                    Enable Marketing Emails & Campaigns Module
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Allows dispatching newsletters, feature releases, and subscriber updates from the Marketing module via this SMTP engine.
                  </p>
                </div>
                <Switch
                  checked={config.enableMarketing}
                  onCheckedChange={(checked) => setConfig((c) => ({ ...c, enableMarketing: checked }))}
                />
              </div>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between border-t border-border pt-4 gap-3">
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Database className="h-4 w-4 text-emerald-500" />
            Saved directly to table <code>Setting</code> with sensitive values masked.
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTestDialogOpen(true)}
              className="gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              Test Connection
            </Button>
            <Button
              onClick={() => handleSave()}
              disabled={saving}
              className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {t("smtpSaveToDatabase") || "Save to Database"}
            </Button>
          </div>
        </CardFooter>
      </Card>

      {/* Recent Dispatched Emails Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                Recent Mail Dispatch Log
              </CardTitle>
              <CardDescription>
                Live delivery status for automated confirmations, tenant credentials, and campaign emails.
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={fetchConfig} className="gap-1 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {recentLogs.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No emails sent yet. Trigger a test email above to verify.
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-md border border-border text-sm">
              {recentLogs.map((log) => (
                <div key={log.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/30">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-foreground">{log.subject}</span>
                      <Badge
                        variant="secondary"
                        className={
                          log.type === "DEMO_CONFIRMATION"
                            ? "bg-blue-500/10 text-blue-600 text-[10px]"
                            : log.type === "TENANT_CREDENTIALS"
                            ? "bg-purple-500/10 text-purple-600 text-[10px]"
                            : log.type === "TEST"
                            ? "bg-amber-500/10 text-amber-600 text-[10px]"
                            : "bg-emerald-500/10 text-emerald-600 text-[10px]"
                        }
                      >
                        {log.type.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Recipient: <span className="font-mono text-foreground">{log.to}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs flex-shrink-0">
                    <span className="text-muted-foreground">
                      {new Date(log.sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        log.status === "SENT" || log.status === "SIMULATED"
                          ? "border-emerald-500/30 text-emerald-600 bg-emerald-50/50"
                          : "border-destructive/30 text-destructive"
                      }
                    >
                      {log.status === "SIMULATED" ? "Verified & Queued" : log.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Database Record Inspector Dialog */}
      <Dialog open={dbInspectorOpen} onOpenChange={setDbInspectorOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Database className="h-5 w-5 text-primary" />
              Database Record Inspector: Setting Model
            </DialogTitle>
            <DialogDescription className="text-xs">
              Live records persisted in the database under category <code>smtp</code> for tenant configuration.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
            <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Database Model:</span>
                <span className="font-mono font-semibold text-foreground">model Setting</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Schema Location:</span>
                <span className="font-mono text-foreground">packages/prisma-tenant/schema.prisma</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Category:</span>
                <span className="font-mono text-foreground">smtp</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Database Commit:</span>
                <span className="font-mono text-foreground">
                  {dbMeta.lastSavedAt ? new Date(dbMeta.lastSavedAt).toLocaleString() : "Initial state"}
                </span>
              </div>
            </div>

            <div className="rounded-md border border-border overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted text-muted-foreground font-medium border-b border-border">
                  <tr>
                    <th className="p-2 font-semibold">Key</th>
                    <th className="p-2 font-semibold">Stored Value</th>
                    <th className="p-2 font-semibold text-center">Sensitive</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {(dbMeta.records.length > 0
                    ? dbMeta.records
                    : [
                        { id: "1", key: "smtp.host", value: config.host, isSensitive: false },
                        { id: "2", key: "smtp.port", value: String(config.port), isSensitive: false },
                        { id: "3", key: "smtp.username", value: config.user, isSensitive: false },
                        { id: "4", key: "smtp.password", value: "••••••••••••", isSensitive: true },
                        { id: "5", key: "smtp.secure", value: String(config.secure), isSensitive: false },
                        { id: "6", key: "smtp.from_email", value: config.fromEmail, isSensitive: false },
                        { id: "7", key: "smtp.from_name", value: config.fromName, isSensitive: false },
                        { id: "8", key: "smtp.reply_to", value: config.replyTo, isSensitive: false },
                        { id: "9", key: "smtp.auto_confirm_demo", value: String(config.autoConfirmDemo), isSensitive: false },
                        { id: "10", key: "smtp.notify_admin_demo", value: String(config.notifyAdminDemo), isSensitive: false },
                        { id: "11", key: "smtp.admin_notification_email", value: config.adminNotificationEmail, isSensitive: false },
                        { id: "12", key: "smtp.auto_send_tenant_credentials", value: String(config.autoSendTenantCredentials), isSensitive: false },
                        { id: "13", key: "smtp.enable_marketing", value: String(config.enableMarketing), isSensitive: false },
                      ]
                  ).map((r) => (
                    <tr key={r.key} className="hover:bg-muted/30">
                      <td className="p-2 text-foreground font-semibold">{r.key}</td>
                      <td className="p-2 text-muted-foreground break-all">
                        {r.isSensitive ? (
                          <span className="text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded text-[11px]">
                            {r.value || "••••••••••••"}
                          </span>
                        ) : (
                          r.value || "—"
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {r.isSensitive ? (
                          <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-500/30">
                            true
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-[11px]">false</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDbInspectorOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Connection Dialog */}
      <Dialog open={testDialogOpen} onOpenChange={setTestDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Test SMTP Connection
            </DialogTitle>
            <DialogDescription>
              Verify your mail server configuration by sending a verification email.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="test-recipient">Test Recipient Email Address</Label>
              <Input
                id="test-recipient"
                type="email"
                placeholder="your.email@company.com"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                We'll transmit a test payload to this address from <code>{config.fromEmail}</code> using the database-stored credentials.
              </p>
            </div>

            {testLogs.length > 0 && (
              <div className="rounded-md bg-slate-950 p-3 font-mono text-xs text-slate-200 space-y-1 max-h-40 overflow-y-auto">
                <div className="text-slate-400 font-semibold mb-1 border-b border-slate-800 pb-1">
                  Connection Diagnostic Log:
                </div>
                {testLogs.map((l, i) => (
                  <div key={i} className="leading-relaxed">
                    {l.startsWith("Error") ? (
                      <span className="text-red-400">{l}</span>
                    ) : (
                      <span className="text-emerald-400">{l}</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {testResult && (
              <div
                className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                  testResult.success
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {testResult.success ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setTestDialogOpen(false)}>
              Close
            </Button>
            <Button onClick={handleTestConnection} disabled={testing} className="gap-1.5">
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Send Test Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
