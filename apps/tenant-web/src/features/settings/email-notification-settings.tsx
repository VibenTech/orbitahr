"use client";

import * as React from "react";
import { CheckCircle2, ClipboardCheck, FolderKanban, Loader2, Mail, Package, Send, Server, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type EmailEvent = { id: string; label: string; defaultEnabled: boolean };
type EmailGroup = { id: string; label: string; events: EmailEvent[] };
type DeliverySettings = {
  provider: "orbita" | "custom_smtp";
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
  replyTo: string;
  hasPassword: boolean;
};

const EMPTY_DELIVERY: DeliverySettings = { provider: "orbita", host: "", port: 587, secure: false, username: "", password: "", fromEmail: "", fromName: "", replyTo: "", hasPassword: false };

const GROUP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  projects: FolderKanban,
  assets: Package,
  approvals: ClipboardCheck,
  people: UsersRound,
};

export function EmailNotificationSettings({ isDedicatedPage = false }: { isDedicatedPage?: boolean }) {
  const [groups, setGroups] = React.useState<EmailGroup[]>([]);
  const [preferences, setPreferences] = React.useState<Record<string, boolean>>({});
  const [savedPreferences, setSavedPreferences] = React.useState<Record<string, boolean>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [delivery, setDelivery] = React.useState<DeliverySettings>(EMPTY_DELIVERY);
  const [savedDelivery, setSavedDelivery] = React.useState<DeliverySettings>(EMPTY_DELIVERY);
  const [savingDelivery, setSavingDelivery] = React.useState(false);
  const [testRecipient, setTestRecipient] = React.useState("");
  const [testing, setTesting] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [notificationsResponse, deliveryResponse] = await Promise.all([
        fetch("/api/settings/email-notifications", { cache: "no-store" }),
        fetch("/api/settings/email-delivery", { cache: "no-store" }),
      ]);
      const [notificationsResult, deliveryResult] = await Promise.all([notificationsResponse.json(), deliveryResponse.json()]);
      if (!notificationsResponse.ok || !notificationsResult.success || !notificationsResult.data) throw new Error(notificationsResult.message || "Could not load email settings");
      if (!deliveryResponse.ok || !deliveryResult.success || !deliveryResult.data) throw new Error(deliveryResult.message || "Could not load email delivery settings");
      setGroups(notificationsResult.data.groups);
      setPreferences(notificationsResult.data.preferences);
      setSavedPreferences(notificationsResult.data.preferences);
      setDelivery({ ...EMPTY_DELIVERY, ...deliveryResult.data.settings, password: "" });
      setSavedDelivery({ ...EMPTY_DELIVERY, ...deliveryResult.data.settings, password: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load email settings");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void load(); }, [load]);

  const dirty = Object.keys(preferences).some((key) => preferences[key] !== savedPreferences[key]);
  const deliveryDirty = Object.keys(delivery).some((key) => key !== "hasPassword" && delivery[key as keyof DeliverySettings] !== savedDelivery[key as keyof DeliverySettings]);
  const toggle = (id: string, checked: boolean) => setPreferences((current) => ({ ...current, [id]: checked }));

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/settings/email-notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Could not save email settings");
      setPreferences(result.data.preferences);
      setSavedPreferences(result.data.preferences);
      toast.success("Email preferences saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save email settings");
    } finally {
      setSaving(false);
    }
  };

  const saveDelivery = async () => {
    setSavingDelivery(true);
    try {
      const response = await fetch("/api/settings/email-delivery", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: delivery }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Could not save email delivery settings");
      const saved = { ...EMPTY_DELIVERY, ...result.data.settings, password: "" };
      setDelivery(saved);
      setSavedDelivery(saved);
      toast.success(saved.provider === "orbita" ? "OrbitaHR email delivery selected" : "Your mail server settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save email delivery settings");
    } finally {
      setSavingDelivery(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    try {
      const response = await fetch("/api/settings/email-delivery/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipient: testRecipient }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "SMTP test failed");
      toast.success("Test email sent");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "SMTP test failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Mail className="h-5 w-5" /></div>
          <div>
            {isDedicatedPage && <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Workspace settings</p>}
            <h2 className="text-xl font-semibold text-foreground">Email settings</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Choose how your workspace sends email and select which HR and collaboration events should notify people.</p>
          </div>
        </div>
        <Button onClick={save} disabled={loading || saving || !dirty} className="shrink-0">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
          {saving ? "Saving…" : "Save preferences"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Email delivery</CardTitle>
          <CardDescription>Choose OrbitaHR-managed delivery or send from your organization’s mail server. Tenant emails identify your organization in the sender name, subject, and message footer.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Email provider</legend>
            <label className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${delivery.provider === "orbita" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40"}`}>
              <input type="radio" name="email-provider" className="mt-1 accent-primary" checked={delivery.provider === "orbita"} onChange={() => setDelivery((current) => ({ ...current, provider: "orbita" }))} />
              <span><span className="flex items-center gap-2 text-sm font-medium"><Mail className="h-4 w-4 text-primary" />OrbitaHR delivery</span><span className="mt-1 block text-xs text-muted-foreground">Use OrbitaHR’s managed mail service. No mail server setup required.</span></span>
            </label>
            <label className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${delivery.provider === "custom_smtp" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40"}`}>
              <input type="radio" name="email-provider" className="mt-1 accent-primary" checked={delivery.provider === "custom_smtp"} onChange={() => setDelivery((current) => ({ ...current, provider: "custom_smtp" }))} />
              <span><span className="flex items-center gap-2 text-sm font-medium"><Server className="h-4 w-4 text-primary" />Your mail server (SMTP)</span><span className="mt-1 block text-xs text-muted-foreground">Send from your organization’s verified email address.</span></span>
            </label>
          </fieldset>

          {delivery.provider === "custom_smtp" && (
            <div className="space-y-4 rounded-lg border border-border p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="smtp-host">SMTP host</Label><Input id="smtp-host" autoComplete="url" placeholder="smtp.example.com" value={delivery.host} onChange={(e) => setDelivery((current) => ({ ...current, host: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-port">Port</Label><Input id="smtp-port" inputMode="numeric" type="number" min={1} max={65535} value={delivery.port} onChange={(e) => setDelivery((current) => ({ ...current, port: Number(e.target.value) }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-username">Username</Label><Input id="smtp-username" autoComplete="username" value={delivery.username} onChange={(e) => setDelivery((current) => ({ ...current, username: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-password">Password</Label><Input id="smtp-password" type="password" autoComplete="new-password" placeholder={delivery.hasPassword ? "Saved password (leave blank to keep)" : "SMTP password"} value={delivery.password} onChange={(e) => setDelivery((current) => ({ ...current, password: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-from-email">Sender email</Label><Input id="smtp-from-email" type="email" autoComplete="email" placeholder="people@example.com" value={delivery.fromEmail} onChange={(e) => setDelivery((current) => ({ ...current, fromEmail: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-from-name">Sender name</Label><Input id="smtp-from-name" placeholder="Acme People Team" value={delivery.fromName} onChange={(e) => setDelivery((current) => ({ ...current, fromName: e.target.value }))} /></div>
                <div className="space-y-2"><Label htmlFor="smtp-reply-to">Reply-to email (optional)</Label><Input id="smtp-reply-to" type="email" autoComplete="email" placeholder="hr@example.com" value={delivery.replyTo} onChange={(e) => setDelivery((current) => ({ ...current, replyTo: e.target.value }))} /></div>
                <label className="flex min-h-10 items-center gap-2 text-sm"><Checkbox checked={delivery.secure} onCheckedChange={(checked) => setDelivery((current) => ({ ...current, secure: checked === true }))} />Use implicit TLS (usually port 465)</label>
              </div>
              <p className="text-xs text-muted-foreground">Credentials are encrypted before they are stored. Use a public SMTP hostname; private network destinations are blocked. Verify your provider allows sending from the sender address above.</p>
              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 space-y-2"><Label htmlFor="smtp-test-recipient">Test recipient</Label><Input id="smtp-test-recipient" type="email" autoComplete="email" placeholder="you@example.com" value={testRecipient} onChange={(e) => setTestRecipient(e.target.value)} /></div>
                <Button type="button" variant="outline" disabled={testing || savingDelivery || deliveryDirty || (!delivery.hasPassword && !delivery.password) || !testRecipient} onClick={sendTest}>
                  {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}{testing ? "Sending…" : "Send test"}
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">Account access and security emails, such as invitations and password recovery, remain enabled.</p>
            <Button type="button" variant="outline" onClick={saveDelivery} disabled={loading || savingDelivery || !deliveryDirty}>
              {savingDelivery && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{savingDelivery ? "Saving…" : "Save delivery"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading email preferences…</div>
      ) : groups.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No email notification options are available.</CardContent></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {groups.map((group) => {
            const Icon = GROUP_ICONS[group.id] ?? Mail;
            const allChecked = group.events.every((event) => preferences[event.id]);
            const someChecked = group.events.some((event) => preferences[event.id]);
            return (
              <Card key={group.id}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-muted p-2 text-muted-foreground"><Icon className="h-4 w-4" /></div>
                    <div><CardTitle className="text-base">{group.label}</CardTitle><CardDescription className="mt-1">Choose email events for this area.</CardDescription></div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox id={`${group.id}-all`} checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(checked) => group.events.forEach((event) => toggle(event.id, checked === true))} aria-label={`Select all ${group.label} emails`} />
                    <Label htmlFor={`${group.id}-all`} className="cursor-pointer text-xs text-muted-foreground">All</Label>
                  </div>
                </CardHeader>
                <CardContent className="space-y-1 border-t pt-3">
                  {group.events.map((event) => (
                    <label key={event.id} htmlFor={`email-${event.id}`} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50">
                      <Checkbox id={`email-${event.id}`} checked={Boolean(preferences[event.id])} onCheckedChange={(checked) => toggle(event.id, checked === true)} />
                      <span className="text-sm text-foreground">{event.label}</span>
                    </label>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
