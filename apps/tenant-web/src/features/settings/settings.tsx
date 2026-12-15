"use client";

import * as React from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import {
  Settings,
  Mail,
  Building2,
  Users,
  ShieldCheck,
  Plug,
  Bell,
  Palette,
  CreditCard,
  Database,
  AlertTriangle,
  Check,
  Loader2,
  LayoutDashboard,
  Sun,
  Moon,
  Monitor,
  Search,
  Plus,
  Download,
  Trash2,
  Shield,
  KeyRound,
  Fingerprint,
  Link2,
  Unlink,
  Network,
  Coins,
  Boxes,
  type LucideIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  SelectGroup,
  SelectLabel,
  SelectSeparator,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { openConfirm } from "@/lib/orbita/modal-store";
import { PanelConfigurator } from "@/features/settings/panel-configurator";
import { RbacAdmin } from "@/features/settings/rbac-admin";
import { DepartmentsManager } from "@/features/settings/departments-manager";
import { CurrencyAdmin } from "@/features/settings/currency-admin";
import { WorkspacesManager } from "@/features/settings/workspaces-manager";
import { EmailNotificationSettings } from "@/features/settings/email-notification-settings";
import { TIMEZONE_OPTIONS } from "@/features/settings/timezone-options";
import { usePositions, useEmployees } from "@/hooks/use-entities";
import { useTeamMembers, useRoles, useAssignRole, useUnassignRole } from "@/hooks/use-rbac";
import { useCan } from "@/hooks/use-permission";
import type { TeamMemberRow } from "@/lib/api/rbac";
import { useActiveWorkspaceId } from "@/lib/stores/auth-store";
import { useGeneralSettings, useOrganizationSettings } from "@/hooks/use-settings";

/* ----------------------------------------------------------------------------
 * Nav config
 * -------------------------------------------------------------------------- */

type SectionId =
  | "general"
  | "organization"
  | "workspaces"
  | "departments"
  | "currencies"
  | "team"
  | "rbac"
  | "authentication"
  | "integrations"
  | "smtp"
  | "notifications"
  | "appearance"
  | "billing"
  | "privacy"
  | "dashboards"
  | "danger";

type NavItem = { id: SectionId; label: string; icon: LucideIcon };

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Workspace",
    items: [
      { id: "general", label: "General", icon: Settings },
      { id: "organization", label: "Organization", icon: Building2 },
      { id: "workspaces", label: "Workspaces", icon: Boxes },
      { id: "departments", label: "Departments", icon: Network },
      { id: "currencies", label: "Currencies", icon: Coins },
      { id: "team", label: "Team & Roles", icon: Users },
      { id: "rbac", label: "Roles & Permissions", icon: ShieldCheck },
      { id: "dashboards", label: "Dashboard Panels", icon: LayoutDashboard },
    ],
  },
  {
    title: "Security",
    items: [
      { id: "authentication", label: "Authentication", icon: ShieldCheck },
      { id: "privacy", label: "Data & Privacy", icon: Database },
    ],
  },
  {
    title: "Email & integrations",
    items: [
      { id: "smtp", label: "Email notifications", icon: Mail },
      { id: "integrations", label: "Integrations", icon: Plug },
      { id: "notifications", label: "Notifications", icon: Bell },
      { id: "appearance", label: "Appearance", icon: Palette },
    ],
  },
  {
    title: "Billing",
    items: [
      { id: "billing", label: "Billing", icon: CreditCard },
    ],
  },
  {
    title: "Advanced",
    items: [
      { id: "danger", label: "Danger Zone", icon: AlertTriangle },
    ],
  },
];

const SECTION_META: Record<SectionId, { title: string; description: string }> = {
  general: { title: "General", description: "Your current workspace — name, description, and timezone" },
  organization: { title: "Organization", description: "Company identity, locale defaults, fiscal year, working days" },
  workspaces: { title: "Workspaces", description: "Create, rename, and manage every workspace in this organization" },
  departments: { title: "Departments", description: "Org units employees are assigned to" },
  currencies: { title: "Currencies", description: "Choose which currencies are available for salary and payroll" },
  team: { title: "Team & Roles", description: "Roles, permissions, and access matrix" },
  authentication: { title: "Authentication", description: "SSO, MFA, and session policies" },
  smtp: { title: "Email notifications", description: "Choose which project, asset, approval, and people operations emails your workspace sends" },
  integrations: { title: "Integrations", description: "Connect OrbitaHR to your favorite tools" },
  notifications: { title: "Notifications", description: "Default notification preferences for your workspace" },
  appearance: { title: "Appearance", description: "Theme, accent color, density, and layout" },
  billing: { title: "Billing", description: "Plan, usage, and invoice history" },
  privacy: { title: "Data & Privacy", description: "Data residency, retention, and export controls" },
  rbac: { title: "Roles & Permissions", description: "Full RBAC — roles, positions, and field-level permissions" },
  dashboards: { title: "Dashboard Panels", description: "Configure which panels each role sees — no code needed" },
  danger: { title: "Danger Zone", description: "Irreversible and destructive actions" },
};

/* ----------------------------------------------------------------------------
 * Integrations data
 * -------------------------------------------------------------------------- */

type Integration = {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  tone: string;
  connected: boolean;
  category: string;
};

const INTEGRATIONS: Integration[] = [
  { id: "i1", name: "Slack", description: "Send notifications and approve requests from Slack", icon: Bell, tone: "bg-[#4A154B]/10 text-[#4A154B] dark:text-fuchsia-300", connected: true, category: "Communication" },
  { id: "i2", name: "Google Workspace", description: "SSO, calendar sync, and Drive imports", icon: KeyRound, tone: "bg-info/10 text-info", connected: true, category: "Identity" },
  { id: "i3", name: "Jira", description: "Sync projects and link issues to time off", icon: Shield, tone: "bg-primary/10 text-primary", connected: true, category: "Project" },
  { id: "i4", name: "GitHub", description: "Connect repos for engineering performance insights", icon: Link2, tone: "bg-secondary text-foreground", connected: false, category: "Developer" },
  { id: "i5", name: "Zoom", description: "Auto-create meeting links for interviews and 1:1s", icon: Monitor, tone: "bg-info/10 text-info", connected: true, category: "Video" },
  { id: "i6", name: "BambooHR", description: "Migrate employee data from BambooHR", icon: Database, tone: "bg-success/10 text-success", connected: false, category: "HRIS" },
  { id: "i7", name: "QuickBooks", description: "Sync payroll expenses with QuickBooks", icon: CreditCard, tone: "bg-success/10 text-success", connected: false, category: "Finance" },
  { id: "i8", name: "Greenhouse", description: "Sync candidates and interview feedback", icon: Users, tone: "bg-success/10 text-success", connected: false, category: "ATS" },
];

/* ----------------------------------------------------------------------------
 * Module
 * -------------------------------------------------------------------------- */

export function SettingsModule() {
  const [active, setActive] = React.useState<SectionId>("general");
  const canViewWorkspaces = useCan("workspace", "view");

  // NAV_GROUPS is static; the Workspaces tab is the only permission-gated
  // entry, so filter it out here (both the mobile Select and desktop nav
  // render from this list).
  const visibleNavGroups = React.useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.id !== "workspaces" || canViewWorkspaces),
      })).filter((group) => group.items.length > 0),
    [canViewWorkspaces],
  );

  const effectiveActive: SectionId = active === "workspaces" && !canViewWorkspaces ? "general" : active;
  const meta = SECTION_META[effectiveActive];

  return (
    <ModuleScaffold>
      <PageHeader
        title="Settings"
        description="Workspace and system configuration"
        icon={<Settings className="h-5 w-5" />}
        breadcrumbs={[{ label: "System" }, { label: "Settings" }]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[224px_1fr]">
        {/* Left sidebar — settings nav */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          {/* Mobile / tablet: collapse the nav into a dropdown */}
          <div className="lg:hidden">
            <Select value={effectiveActive} onValueChange={(v) => setActive(v as SectionId)}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select a section" />
              </SelectTrigger>
              <SelectContent>
                {visibleNavGroups.map((group, i) => (
                  <React.Fragment key={group.title}>
                    {i > 0 && <SelectSeparator />}
                    <SelectGroup>
                      <SelectLabel>{group.title}</SelectLabel>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <SelectItem key={item.id} value={item.id}>
                            <Icon className="h-4 w-4 shrink-0" />
                            <span>{item.label}</span>
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  </React.Fragment>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Desktop: full grouped nav */}
          <nav className="hidden space-y-5 lg:block">
            {visibleNavGroups.map((group) => (
              <div key={group.title}>
                <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.title}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = effectiveActive === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          onClick={() => setActive(item.id)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                            isActive
                              ? "bg-primary/10 text-primary"
                              : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
                            item.id === "danger" && !isActive && "text-destructive/80 hover:bg-destructive/10 hover:text-destructive",
                            item.id === "danger" && isActive && "bg-destructive/10 text-destructive",
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Right content */}
        <div className="min-w-0 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-foreground">{meta.title}</h2>
              <p className="mt-0.5 text-[13px] text-muted-foreground">{meta.description}</p>
            </div>
          </div>

          {effectiveActive === "general" && <GeneralSection />}
          {effectiveActive === "organization" && <OrganizationSection />}
          {effectiveActive === "workspaces" && <WorkspacesManager />}
          {effectiveActive === "departments" && <DepartmentsManager />}
          {effectiveActive === "currencies" && <CurrencyAdmin />}
          {effectiveActive === "team" && <TeamSection onOpenRolesPermissions={() => setActive("rbac")} />}
          {effectiveActive === "rbac" && <RbacSection />}
          {effectiveActive === "authentication" && <AuthenticationSection />}
          {effectiveActive === "smtp" && <EmailNotificationSettings />}
          {effectiveActive === "integrations" && <IntegrationsSection />}
          {effectiveActive === "notifications" && <NotificationsSection />}
          {effectiveActive === "appearance" && <AppearanceSection />}
          {effectiveActive === "billing" && <BillingSection />}
          {effectiveActive === "privacy" && <PrivacySection />}
          {effectiveActive === "dashboards" && <DashboardPanelsSection />}
          {effectiveActive === "danger" && <DangerSection onOpenWorkspaces={() => setActive("workspaces")} />}
        </div>
      </div>
    </ModuleScaffold>
  );
}

/* ----------------------------------------------------------------------------
 * Section: General
 * -------------------------------------------------------------------------- */

const WORKSPACE_TZ_DEFAULT = "__default__";

function GeneralSection() {
  const { settings, isLoading, isError, refetch, isUpdating, updateSettings } = useGeneralSettings();
  const canEdit = useCan("workspace", "edit");

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [timezone, setTimezone] = React.useState<string>(WORKSPACE_TZ_DEFAULT);

  React.useEffect(() => {
    if (settings) {
      setName(settings.name || "");
      setDescription(settings.description || "");
      setTimezone(settings.timezone || WORKSPACE_TZ_DEFAULT);
    }
  }, [settings]);

  const handleReset = () => {
    if (settings) {
      setName(settings.name || "");
      setDescription(settings.description || "");
      setTimezone(settings.timezone || WORKSPACE_TZ_DEFAULT);
    }
    toast("Changes discarded");
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Workspace name cannot be empty");
      return;
    }
    await updateSettings({
      name: name.trim(),
      description: description.trim() || null,
      timezone: timezone === WORKSPACE_TZ_DEFAULT ? null : timezone,
    });
  };

  if (isError && !settings) return <SettingsLoadError onRetry={() => void refetch()} />;
  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading general settings…</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Current workspace
          {settings?.isDefault && <Badge variant="info" size="sm">Default</Badge>}
        </CardTitle>
        <CardDescription>
          These settings apply only to this workspace. Company-wide identity and locale
          defaults live under Organization.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Identity strip: avatar, slug, membership counts */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-600 text-2xl font-semibold text-white shadow-md">
            {name ? name.charAt(0).toUpperCase() : "W"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{settings?.name}</p>
            <p className="truncate font-mono text-[12px] text-muted-foreground">/{settings?.slug}</p>
            {settings?.counts && (
              <p className="mt-1 text-[12px] text-muted-foreground">
                <span className="tabular-nums font-medium text-foreground">{settings.counts.members}</span> members
                <span className="mx-1.5">·</span>
                <span className="tabular-nums font-medium text-foreground">{settings.counts.employees}</span> employees
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Workspace name" description="Shown in the sidebar and the workspace switcher">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Berlin Office"
              disabled={!canEdit}
            />
          </Field>
          <Field label="Timezone" description="Overrides the organization default for this workspace">
            <Select value={timezone} onValueChange={setTimezone} disabled={!canEdit}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={WORKSPACE_TZ_DEFAULT}>Use organization default</SelectItem>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field label="Description" description="What this workspace is for — a team, office, or division">
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Everyone based in the Berlin office"
            rows={3}
            disabled={!canEdit}
          />
        </Field>

        {!canEdit && (
          <p className="text-[12px] text-muted-foreground">
            You need workspace edit permission to change these settings.
          </p>
        )}
      </CardContent>
      {canEdit && (
        <CardFooter className="justify-end gap-2 border-t border-border bg-muted/30 py-4 rounded-b-xl">
          <Button variant="ghost" size="sm" onClick={handleReset} disabled={isUpdating}>
            Cancel
          </Button>
          <Button size="sm" className="gap-1.5" onClick={handleSave} disabled={isUpdating}>
            {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Save changes
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Organization
 * -------------------------------------------------------------------------- */

function OrganizationSection() {
  const { settings, isLoading, isError, refetch, isUpdating, updateSettings } = useOrganizationSettings();
  const canEdit = useCan("settings", "edit");

  const dayOptions = [
    { label: "Sun", value: "sun" },
    { label: "Mon", value: "mon" },
    { label: "Tue", value: "tue" },
    { label: "Wed", value: "wed" },
    { label: "Thu", value: "thu" },
    { label: "Fri", value: "fri" },
    { label: "Sat", value: "sat" },
  ];

  const [companyName, setCompanyName] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [timezone, setTimezone] = React.useState("UTC");
  const [locale, setLocale] = React.useState("en-US");
  const [dateFormat, setDateFormat] = React.useState("MM/DD/YYYY");
  const [firstDayOfWeek, setFirstDayOfWeek] = React.useState("mon");
  const [legalName, setLegalName] = React.useState("");
  const [ein, setEin] = React.useState("");
  const [industry, setIndustry] = React.useState("software");
  const [companySize, setCompanySize] = React.useState("200-500");
  const [fiscalYearStart, setFiscalYearStart] = React.useState("01-01");
  const [holidayCalendar, setHolidayCalendar] = React.useState("us");
  const [workingDays, setWorkingDays] = React.useState<Set<string>>(new Set(["mon", "tue", "wed", "thu", "fri"]));
  const [standardHours, setStandardHours] = React.useState<number>(8);
  const [probationMonths, setProbationMonths] = React.useState<number>(3);

  const hydrate = (s: NonNullable<typeof settings>) => {
    setCompanyName(s.name || "");
    setLogoUrl(s.logoUrl || "");
    setTimezone(s.timezone || "UTC");
    setLocale(s.locale || "en-US");
    setDateFormat(s.dateFormat || "MM/DD/YYYY");
    setFirstDayOfWeek(s.firstDayOfWeek || "mon");
    setLegalName(s.legalName || "");
    setEin(s.ein || "");
    setIndustry(s.industry || "software");
    setCompanySize(s.companySize || "200-500");
    setFiscalYearStart(s.fiscalYearStart || "01-01");
    setHolidayCalendar(s.holidayCalendar || "us");
    setStandardHours(s.standardHours ?? 8);
    setProbationMonths(s.probationMonths ?? 3);
    if (s.workingDays) {
      const parsed = s.workingDays.split(",").map((d) => d.trim().toLowerCase());
      setWorkingDays(new Set(parsed));
    }
  };

  React.useEffect(() => {
    if (settings) hydrate(settings);
  }, [settings]);

  const toggleDay = (d: string) => {
    setWorkingDays((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      return next;
    });
  };

  const handleReset = () => {
    if (settings) hydrate(settings);
    toast("Changes discarded");
  };

  const handleSave = async () => {
    if (!companyName.trim()) {
      toast.error("Company name cannot be empty");
      return;
    }
    const workingDaysStr = Array.from(workingDays).join(",");
    await updateSettings({
      name: companyName.trim(),
      logoUrl: logoUrl.trim() || null,
      timezone,
      locale,
      dateFormat,
      firstDayOfWeek,
      legalName: legalName.trim() || null,
      ein: ein.trim() || null,
      industry,
      companySize,
      fiscalYearStart,
      holidayCalendar,
      workingDays: workingDaysStr,
      standardHours,
      probationMonths,
    });
  };

  if (isError && !settings) return <SettingsLoadError onRetry={() => void refetch()} />;
  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-sm text-muted-foreground">Loading organization settings…</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Profile</CardTitle>
        <CardDescription>Identity, locale defaults, legal entity, and operational details for the whole organization</CardDescription>
      </CardHeader>
      <CardContent>
        <fieldset disabled={!canEdit} className="min-w-0 space-y-5">
        {/* Company identity */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {logoUrl.trim() ? (
            <img
              src={logoUrl.trim()}
              alt="Company logo"
              loading="lazy"
              decoding="async"
              className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-md"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-600 text-2xl font-semibold text-white shadow-md">
              {companyName ? companyName.charAt(0).toUpperCase() : "O"}
            </div>
          )}
          <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Company name" description="Shown across the app and on the login page">
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="e.g. Orbita Labs" />
            </Field>
            <Field label="Logo URL" description="PNG or SVG image URL">
              <div className="flex items-center gap-2">
                <Input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://…/logo.png"
                />
                {logoUrl.trim() && (
                  <Button variant="ghost" size="sm" className="shrink-0 text-[13px] text-muted-foreground" onClick={() => setLogoUrl("")}>
                    Remove
                  </Button>
                )}
              </div>
            </Field>
          </div>
        </div>

        <Field label="Organization URL" description="Your unique OrbitaHR address — contact support to change it">
          <div className="flex items-center rounded-md border border-input bg-muted/40 shadow-xs">
            <span className="border-r border-input px-3 py-2 text-[13px] text-muted-foreground">orbitahr.app/</span>
            <span className="flex-1 px-3 font-mono text-sm text-muted-foreground">{settings?.slug ?? ""}</span>
          </div>
        </Field>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Default timezone" description="Used unless a workspace overrides it">
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIMEZONE_OPTIONS.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>{tz.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Language" description="Default language for new users">
            <Select value={locale} onValueChange={setLocale}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="es-ES">Español</SelectItem>
                <SelectItem value="fr-FR">Français</SelectItem>
                <SelectItem value="de-DE">Deutsch</SelectItem>
                <SelectItem value="ja-JP">日本語</SelectItem>
                <SelectItem value="pt-PT">Português</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Date format" description="How dates are displayed across the app">
            <Select value={dateFormat} onValueChange={setDateFormat}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="MM/DD/YYYY">MM/DD/YYYY (04/16/2025)</SelectItem>
                <SelectItem value="DD/MM/YYYY">DD/MM/YYYY (16/04/2025)</SelectItem>
                <SelectItem value="YYYY-MM-DD">YYYY-MM-DD (2025-04-16)</SelectItem>
                <SelectItem value="long">April 16, 2025</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="First day of week" description="Used in calendar and time-off views">
            <Select value={firstDayOfWeek} onValueChange={setFirstDayOfWeek}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="sun">Sunday</SelectItem>
                <SelectItem value="mon">Monday</SelectItem>
                <SelectItem value="sat">Saturday</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Legal entity name" description="Used on contracts and tax documents">
            <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="e.g. Orbita Labs, Inc." />
          </Field>
          <Field label="Employer ID (EIN)" description="Tax identification number">
            <Input value={ein} onChange={(e) => setEin(e.target.value)} placeholder="e.g. 84-2913847" />
          </Field>
          <Field label="Industry" description="Sector your company operates in">
            <Select value={industry} onValueChange={setIndustry}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="software">Software / SaaS</SelectItem>
                <SelectItem value="finance">Financial Services</SelectItem>
                <SelectItem value="healthcare">Healthcare</SelectItem>
                <SelectItem value="retail">Retail / E-commerce</SelectItem>
                <SelectItem value="manufacturing">Manufacturing</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Company size" description="Headcount range">
            <Select value={companySize} onValueChange={setCompanySize}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1-10">1–10</SelectItem>
                <SelectItem value="11-50">11–50</SelectItem>
                <SelectItem value="51-200">51–200</SelectItem>
                <SelectItem value="200-500">201–500</SelectItem>
                <SelectItem value="500+">500+</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Fiscal year start" description="First month of your fiscal year">
            <Select value={fiscalYearStart} onValueChange={setFiscalYearStart}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="01-01">January</SelectItem>
                <SelectItem value="04-01">April</SelectItem>
                <SelectItem value="07-01">July</SelectItem>
                <SelectItem value="10-01">October</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Holiday calendar" description="Country/region for public holidays">
            <Select value={holidayCalendar} onValueChange={setHolidayCalendar}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="us">United States</SelectItem>
                <SelectItem value="uk">United Kingdom</SelectItem>
                <SelectItem value="ca">Canada</SelectItem>
                <SelectItem value="au">Australia</SelectItem>
                <SelectItem value="de">Germany</SelectItem>
                <SelectItem value="jp">Japan</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div>
          <Label>Working days</Label>
          <p className="mb-2 mt-1 text-[12px] text-muted-foreground">Days your organization is operational</p>
          <div className="flex flex-wrap gap-2">
            {dayOptions.map((d) => {
              const on = workingDays.has(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={cn(
                    "h-10 w-12 rounded-lg border text-[13px] font-medium transition-colors",
                    on
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                  )}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Standard hours / day" description="Default hours for full-time employees">
            <Input
              type="number"
              value={standardHours}
              onChange={(e) => setStandardHours(Number(e.target.value) || 0)}
              min={1}
              max={24}
            />
          </Field>
          <Field label="Probation period (months)" description="Default probation for new hires">
            <Input
              type="number"
              value={probationMonths}
              onChange={(e) => setProbationMonths(Number(e.target.value) || 0)}
              min={0}
              max={36}
            />
          </Field>
        </div>
        </fieldset>
      </CardContent>
      {canEdit && <CardFooter className="justify-end gap-2 border-t border-border bg-muted/30 py-4 rounded-b-xl">
        <Button variant="ghost" size="sm" onClick={handleReset} disabled={isUpdating}>
          Cancel
        </Button>
        <Button size="sm" className="gap-1.5" onClick={handleSave} disabled={isUpdating}>
          {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save changes
        </Button>
      </CardFooter>}
    </Card>
  );
}

/** Never show an empty form when loading failed: saving it would overwrite the real settings. */
function SettingsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm text-muted-foreground">These settings couldn&apos;t be loaded.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Team & Roles
 * -------------------------------------------------------------------------- */

function TeamSection({ onOpenRolesPermissions }: { onOpenRolesPermissions: () => void }) {
  const { members, isLoading } = useTeamMembers();
  const canAssignRoles = useCan("settings", "edit");
  const canEditEmployees = useCan("employee", "edit");
  const { items: positions } = usePositions();
  const { roles } = useRoles();
  const { update: updateEmployee } = useEmployees();
  const assignRole = useAssignRole();
  const unassignRole = useUnassignRole();
  const activeWorkspaceId = useActiveWorkspaceId();

  const columns: Column<TeamMemberRow>[] = [
    {
      key: "name",
      header: "Member",
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold text-primary">
            {r.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase() || "?"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "position",
      header: "Position",
      cell: (r) => (
        <Select
          value={r.positionId ?? "none"}
          disabled={!canEditEmployees}
          onValueChange={(v) => {
            updateEmployee(r.id, { positionId: v === "none" ? null : v }).catch((err) =>
              toast.error(err.message || "Failed to update position")
            );
          }}
        >
          <SelectTrigger className="h-8 w-[170px] text-[13px]"><SelectValue placeholder="No position" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No position</SelectItem>
            {positions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (r) => {
        const val = r.roleId ? `${r.roleId}:${r.isOrgWide ? "org" : "workspace"}` : "none";
        return (
          <Select
            value={val}
            onValueChange={(v) => {
              if (!r.userId) return;
              if (v === "none") {
                if (r.roleId) unassignRole.mutate({ userId: r.userId, roleId: r.roleId });
              } else {
                const [roleId, scope] = v.split(":");
                assignRole.mutate({
                  roleId,
                  userId: r.userId,
                  workspaceId: scope === "org" ? null : activeWorkspaceId,
                });
              }
            }}
            disabled={!r.userId || !canAssignRoles}
          >
            <SelectTrigger className="h-8 w-[190px] text-[13px]">
              {/* The options read "Assign (…)" under each role's heading, so name the role here. */}
              <SelectValue placeholder="No role">
                {r.roleId ? roles.find((role) => role.id === r.roleId)?.name ?? "Unknown role" : "No role"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No role</SelectItem>
              {roles.map((role) => (
                <SelectGroup key={role.id}>
                  <SelectLabel className="text-[10px] font-semibold text-muted-foreground uppercase">{role.name}</SelectLabel>
                  <SelectItem value={`${role.id}:workspace`} className="pl-4">Assign (Workspace only)</SelectItem>
                  <SelectItem value={`${role.id}:org`} className="pl-4">Assign (Org-wide)</SelectItem>
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      hideable: false,
      cell: (r) => (
        <Badge variant={r.status === "active" ? "success" : "secondary"} size="sm">
          {r.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Team</CardTitle>
            <CardDescription>Everyone in your workspace, their position, and their assigned role</CardDescription>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={onOpenRolesPermissions}>
            <ShieldCheck className="h-4 w-4" /> Manage roles & permissions
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading team…</p>
          ) : (
            <DataTable<TeamMemberRow>
              columns={columns}
              data={members}
              getRowId={(r) => r.id}
              searchKeys={["name", "email"]}
              searchPlaceholder="Search team..."
              pageSize={10}
              exportable={false}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Roles at a glance</CardTitle>
          <CardDescription>Full permission matrix lives in Roles & Permissions → Permission Matrix</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <div key={r.id} className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-2">
                  <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br text-white", r.color)}>
                    <Shield className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-foreground">{r.name}</p>
                    <p className="text-[11px] text-muted-foreground">{r.assignedCount} assigned</p>
                  </div>
                  {r.isSystem && <Badge variant="secondary" size="sm" className="ml-auto">System</Badge>}
                </div>
              </div>
            ))}
          </div>
          <Button variant="ghost" size="sm" className="mt-3 gap-1.5" onClick={onOpenRolesPermissions}>
            <ShieldCheck className="h-3.5 w-3.5" /> Open full permission matrix
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Authentication
 * -------------------------------------------------------------------------- */

function AuthenticationSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[oklch(0.42_0.08_75)] dark:text-warning" />
        <div className="min-w-0 text-[12px] leading-relaxed text-muted-foreground">
          <p className="text-[13px] font-medium text-foreground">Authentication policies are not enforced yet</p>
          <p className="mt-0.5">
            SSO, multi-factor authentication, and session/IP restrictions are planned but not yet wired
            to sign-in enforcement. The controls below are shown for reference only — enabling them has
            no effect on how users actually authenticate. Do not treat them as an active security boundary.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Single Sign-On (SSO)</CardTitle>
          <CardDescription>Allow users to sign in with an identity provider</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <SecurityControlRow
            icon={KeyRound}
            tone="bg-info/10 text-info"
            title="Google Workspace"
            description="Users sign in with their Google account"
          />
          <SecurityControlRow
            icon={Shield}
            tone="bg-primary/10 text-primary"
            title="Microsoft Entra ID"
            description="SAML 2.0 federation with Azure AD"
          />
          <SecurityControlRow
            icon={Link2}
            tone="bg-secondary text-foreground"
            title="Okta"
            description="SAML 2.0 federation with Okta"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Multi-Factor Authentication</CardTitle>
          <CardDescription>Require a second factor for sign-in</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <SecurityControlRow
            icon={Fingerprint}
            tone="bg-success/10 text-success"
            title="Require MFA for all users"
            description="Users must set up TOTP or WebAuthn on next sign-in"
          />
          <SecurityControlRow
            icon={ShieldCheck}
            tone="bg-warning/15 text-[oklch(0.42_0.08_75)] dark:text-warning"
            title="Require MFA for admins"
            description="Mandatory hardware key (WebAuthn) for admin accounts"
          />
          <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <Field label="Session timeout" description="Sign out after this period of inactivity">
              <Select defaultValue="60" disabled>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="60">1 hour</SelectItem>
                  <SelectItem value="240">4 hours</SelectItem>
                  <SelectItem value="never">Never</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Password rotation" description="Force password change every N days">
              <Select defaultValue="90" disabled>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="60">60 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                  <SelectItem value="never">Never</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session Security</CardTitle>
          <CardDescription>Active sessions and device policy</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <SecurityControlRow
            icon={Monitor}
            tone="bg-info/10 text-info"
            title="Restrict to corporate devices"
            description="Only allow sign-in from managed devices"
          />
          <SecurityControlRow
            icon={Shield}
            tone="bg-primary/10 text-primary"
            title="IP allowlist"
            description="Restrict access to specific IP ranges"
          />
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Integrations
 * -------------------------------------------------------------------------- */

function IntegrationsSection() {
  return (
    <div className="space-y-6">
      <NotAvailableNotice title="Integrations are not available yet">
        None of these apps can be connected yet. They are listed so you know what is planned; nothing is
        synced with them today.
      </NotAvailableNotice>
      <Card>
        <CardHeader>
          <CardTitle>Planned integrations</CardTitle>
          <CardDescription>Apps OrbitaHR is planned to work with</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {INTEGRATIONS.map((i) => (
            <SecurityControlRow key={i.id} icon={i.icon} tone={i.tone} title={i.name} description={i.description} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Notifications
 * -------------------------------------------------------------------------- */

function NotificationsSection() {
  const items = [
    { label: "Email digest", description: "Daily summary of pending items" },
    { label: "Mobile push", description: "Real-time push to a mobile app" },
    { label: "Slack", description: "Forward alerts to a Slack channel" },
  ];
  return (
    <div className="space-y-6">
      <NotAvailableNotice title="Workspace notification defaults are not available yet">
        In-app notifications are always on, and each person sees them in the bell. Which emails are sent is set
        under Email notifications. The channels below are planned.
      </NotAvailableNotice>
      <Card>
        <CardHeader>
          <CardTitle>Planned channels</CardTitle>
          <CardDescription>Other ways OrbitaHR is planned to reach people</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {items.map((item) => (
            <SecurityControlRow key={item.label} icon={Bell} tone="bg-primary/10 text-primary" title={item.label} description={item.description} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Appearance
 * -------------------------------------------------------------------------- */

function AppearanceSection() {
  const { theme = "system", setTheme } = useTheme();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>How OrbitaHR looks on this device</CardDescription>
        </CardHeader>
        <CardContent>
          <Label>Theme</Label>
          <p className="mb-2 mt-1 text-[12px] text-muted-foreground">Same as the light/dark switch in the top bar</p>
          <div className="grid grid-cols-3 gap-3 sm:max-w-md">
            {([
              { id: "light", label: "Light", icon: Sun },
              { id: "dark", label: "Dark", icon: Moon },
              { id: "system", label: "System", icon: Monitor },
            ] as const).map((t) => {
              const Icon = t.icon;
              const isActive = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  aria-pressed={isActive}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-xl border p-4 transition-all",
                    isActive ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/30",
                  )}
                >
                  <Icon className={cn("h-5 w-5", isActive ? "text-primary" : "text-muted-foreground")} />
                  <span className={cn("text-[13px] font-medium", isActive ? "text-primary" : "text-foreground")}>{t.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Planned options</CardTitle>
          <CardDescription>Workspace-wide look and feel</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <SecurityControlRow icon={Palette} tone="bg-primary/10 text-primary" title="Accent color" description="Your brand color across the interface" />
          <SecurityControlRow icon={Monitor} tone="bg-info/10 text-info" title="Compact density" description="Tighter rows and spacing" />
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Billing
 * -------------------------------------------------------------------------- */

function NotAvailableNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[oklch(0.42_0.08_75)] dark:text-warning" />
      <div className="min-w-0 text-[12px] leading-relaxed text-muted-foreground">
        <p className="text-[13px] font-medium text-foreground">{title}</p>
        <p className="mt-0.5">{children}</p>
      </div>
    </div>
  );
}

function BillingSection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing</CardTitle>
        <CardDescription>Your plan, seats and invoices</CardDescription>
      </CardHeader>
      <CardContent>
        <NotAvailableNotice title="Billing is not shown in the workspace yet">
          Your plan and invoices are handled by the OrbitaHR team. Contact OrbitaHR support for a copy of an
          invoice or to change your plan.
        </NotAvailableNotice>
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Data & Privacy
 * -------------------------------------------------------------------------- */

function PrivacySection() {
  return (
    <div className="space-y-6">
      <NotAvailableNotice title="Data residency and retention settings are not available yet">
        Data is kept in the region where OrbitaHR hosts your workspace, and nothing is deleted automatically.
        Deleted records go to Trash, where an admin can restore them or remove them for good.
      </NotAvailableNotice>
      <Card>
        <CardHeader>
          <CardTitle>Planned controls</CardTitle>
          <CardDescription>Data settings OrbitaHR is planned to offer</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <SecurityControlRow icon={Database} tone="bg-primary/10 text-primary" title="Choose a data region" description="Pick where employee data is stored" />
          <SecurityControlRow icon={Database} tone="bg-primary/10 text-primary" title="Retention periods" description="Archive audit logs and offboarded employees' records after a set time" />
          <SecurityControlRow icon={Download} tone="bg-info/10 text-info" title="Monthly payroll export" description="Send a payroll export to your own storage every month" />
        </CardContent>
      </Card>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Danger Zone
 * -------------------------------------------------------------------------- */

function DangerSection({ onOpenWorkspaces }: { onOpenWorkspaces: () => void }) {
  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-destructive">
          <AlertTriangle className="h-5 w-5" />
          Danger Zone
        </CardTitle>
        <CardDescription>These actions are irreversible. Proceed with caution.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-foreground">Delete a workspace</p>
            <p className="text-[12px] text-muted-foreground">
              Deleting is done from Workspaces, where you can first move its people to another workspace.
            </p>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={onOpenWorkspaces}>
            <Trash2 className="h-3.5 w-3.5" /> Go to Workspaces
          </Button>
        </div>
        <SecurityControlRow icon={Download} tone="bg-secondary text-foreground" title="Export all workspace data" description="Download one archive of all employee, payroll and document data. Until then, use Export on each list." />
        <SecurityControlRow icon={Users} tone="bg-secondary text-foreground" title="Transfer workspace ownership" description="Make another admin the owner. Until then, contact OrbitaHR support." />
      </CardContent>
    </Card>
  );
}

/* ----------------------------------------------------------------------------
 * Section: Dashboard Panels (dynamic, no-code panel configuration)
 * -------------------------------------------------------------------------- */

function DashboardPanelsSection() {
  return <PanelConfigurator />;
}

/* ----------------------------------------------------------------------------
 * Section: Roles & Permissions (full RBAC)
 * -------------------------------------------------------------------------- */

function RbacSection() {
  return <RbacAdmin />;
}

/* ----------------------------------------------------------------------------
 * Shared form primitives
 * -------------------------------------------------------------------------- */

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {description && <p className="text-[12px] text-muted-foreground">{description}</p>}
    </div>
  );
}

/** Read-only security control shown in the Authentication section. Unlike
 *  ToggleRow it deliberately has NO interactive/persisted state: SSO/MFA/IP
 *  policies are not wired to sign-in enforcement, so an enabled-looking toggle
 *  would create a false sense of security. The disabled switch + "Not available
 *  yet" badge make the roadmap status honest. */
function SecurityControlRow({
  icon: Icon,
  tone,
  title,
  description,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start gap-3 min-w-0">
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", tone)}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-foreground">{title}</p>
          <p className="text-[12px] text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <Badge variant="secondary" size="sm">Not available yet</Badge>
        <Switch checked={false} disabled aria-label={`${title} (not available yet)`} />
      </div>
    </div>
  );
}

