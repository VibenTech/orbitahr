"use client";

import * as React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Mail,
  Send,
  Users,
  Building2,
  Calendar,
  Sparkles,
  RefreshCw,
  Plus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  TrendingUp,
  Eye,
  KeyRound,
  ShieldCheck,
  Search,
  Filter,
  Copy,
  Check,
  Monitor,
  Smartphone,
  Layers,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

interface CampaignItem {
  id: string;
  title: string;
  subject: string;
  previewText?: string;
  fromName: string;
  fromEmail: string;
  audience: string;
  status: "DRAFT" | "SCHEDULED" | "SENDING" | "SENT";
  scheduledAt?: string;
  sentAt?: string;
  templateId: string;
  contentHtml: string;
  recipientCount: number;
  deliveredCount: number;
  openedCount: number;
  clickedCount: number;
  createdAt: string;
}

interface DemoItem {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  companySize?: string;
  message?: string;
  status: "NEW" | "CONTACTED" | "SCHEDULED" | "CONVERTED" | "REJECTED";
  confirmationEmailSent: boolean;
  confirmationEmailSentAt?: string;
  createdAt: string;
  notes?: string;
}

interface TenantItem {
  id: string;
  name: string;
  slug: string;
  adminEmail: string;
  plan: string;
  features: string[];
  isActive: boolean;
  userCount: number;
  credentialsSent: boolean;
  credentialsSentAt?: string;
  createdAt: string;
  lastPasswordSent?: string;
}

interface SubscriberItem {
  id: string;
  email: string;
  name: string;
  company: string;
  segment: string;
  status: string;
  addedAt: string;
}

const TEMPLATE_PRESETS = [
  {
    id: "product_launch",
    name: "OrbitaHR 2026 Feature Release",
    subject: "Introducing OrbitaHR 2026: Next-Gen Unified HR & Global Payroll",
    previewText: "Automate workforce management, biometric attendance, and multi-country payroll.",
    html: `<p>We are thrilled to announce <strong>OrbitaHR 2026</strong> — designed from the ground up to empower modern People teams.</p><p>Key highlights include:</p><ul><li><strong>Biometric Attendance Sync:</strong> Direct hardware clock integration.</li><li><strong>Global Multi-Currency Payroll:</strong> Instant tax calculations and automated paystubs.</li><li><strong>Enterprise Leave Encashment:</strong> Configurable accrual policies and workflows.</li></ul><p>Ready to upgrade your HR operations? Click below to explore what's new.</p>`,
  },
  {
    id: "webinar_invite",
    name: "HR Executive Leadership Webinar",
    subject: "Exclusive Invitation: Modern People Ops & Multi-Country Compliance",
    previewText: "Join 500+ People Leaders for a live 45-minute interactive panel.",
    html: `<p>Dear HR Leader,</p><p>You are cordially invited to our exclusive masterclass: <em>Navigating Global Labor Compliance and AI in Workforce Management</em>.</p><p><strong>Date:</strong> Thursday, October 15, 2026<br /><strong>Time:</strong> 1:00 PM EST / 10:00 AM PST</p><p>Our panel includes enterprise CHROs and labor law experts. Seats are limited to ensure interactive Q&amp;A.</p>`,
  },
  {
    id: "payroll_automation",
    name: "Payroll Automation Quickstart",
    subject: "Cut Your Payroll Processing Time by 75% with OrbitaHR",
    previewText: "Eliminate spreadsheet errors and calculate withholdings in seconds.",
    html: `<p>Payroll doesn't have to be a multi-day ordeal.</p><p>With OrbitaHR's unified ledger, employee timesheets automatically flow into monthly payroll drafts with zero manual data entry.</p><p>Schedule a quick 15-minute consultation to see your own salary rules simulated live.</p>`,
  },
];

export function MarketingModule() {
  const [activeTab, setActiveTab] = React.useState("campaigns");

  // Data states
  const [campaigns, setCampaigns] = React.useState<CampaignItem[]>([]);
  const [demos, setDemos] = React.useState<DemoItem[]>([]);
  const [tenants, setTenants] = React.useState<TenantItem[]>([]);
  const [subscribers, setSubscribers] = React.useState<SubscriberItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Filter states
  const [audienceFilter, setAudienceFilter] = React.useState("ALL");
  const [searchQuery, setSearchQuery] = React.useState("");

  // Modals
  const [createCampaignOpen, setCreateCampaignOpen] = React.useState(false);
  const [newDemoOpen, setNewDemoOpen] = React.useState(false);
  const [newTenantOpen, setNewTenantOpen] = React.useState(false);
  const [newSubscriberOpen, setNewSubscriberOpen] = React.useState(false);
  const [previewCampaign, setPreviewCampaign] = React.useState<CampaignItem | null>(null);
  const [previewDevice, setPreviewDevice] = React.useState<"desktop" | "mobile">("desktop");

  // New Campaign Form State
  const [newCampaign, setNewCampaign] = React.useState({
    title: "",
    subject: "",
    previewText: "",
    audience: "ALL_LEADS",
    templateId: "product_launch",
    contentHtml: TEMPLATE_PRESETS[0].html,
    fromName: "OrbitaHR Marketing",
    fromEmail: "updates@orbitahr.app",
    status: "SENT",
    testRecipient: "",
  });

  // New Demo Request Form State
  const [newDemo, setNewDemo] = React.useState({
    companyName: "",
    contactName: "",
    email: "",
    phone: "",
    companySize: "50-100",
    message: "",
  });

  // New Tenant Form State
  const [newTenant, setNewTenant] = React.useState({
    name: "",
    slug: "",
    adminEmail: "",
    adminPassword: "",
    plan: "GROWTH" as "STARTER" | "GROWTH" | "ENTERPRISE",
    features: ["attendance", "payroll", "leave", "recruitment", "communication"],
    sendWelcomeEmail: true,
  });

  // New Subscriber Form State
  const [newSubscriber, setNewSubscriber] = React.useState({
    email: "",
    name: "",
    company: "",
    segment: "LEAD",
  });

  // Action loaders
  const [submitting, setSubmitting] = React.useState(false);
  const [actionLoadingId, setActionLoadingId] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      const [campRes, demoRes, tenRes, subRes] = await Promise.all([
        fetch("/api/marketing/campaigns").then((r) => r.json()),
        fetch("/api/demo-requests").then((r) => r.json()),
        fetch("/api/tenants").then((r) => r.json()),
        fetch("/api/marketing/subscribers").then((r) => r.json()),
      ]);

      if (campRes.success) setCampaigns(campRes.data);
      if (demoRes.success) setDemos(demoRes.data);
      if (tenRes.success) setTenants(tenRes.data);
      if (subRes.success) setSubscribers(subRes.data);
    } catch {
      toast.error("Failed to load marketing data");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle template selection in campaign modal
  const handleSelectTemplate = (tplId: string) => {
    const tpl = TEMPLATE_PRESETS.find((t) => t.id === tplId);
    if (tpl) {
      setNewCampaign((prev) => ({
        ...prev,
        templateId: tplId,
        subject: tpl.subject,
        previewText: tpl.previewText,
        contentHtml: tpl.html,
      }));
    }
  };

  // Submit New Campaign
  const handleCreateCampaign = async (status: "DRAFT" | "SENT") => {
    if (!newCampaign.title || !newCampaign.subject) {
      toast.error("Please fill in the campaign title and subject line");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCampaign,
          status,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setCreateCampaignOpen(false);
        fetchData();
      } else {
        toast.error(data.error || "Failed to create campaign");
      }
    } catch {
      toast.error("Network error while creating campaign");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Test Campaign Email
  const handleSendCampaignTest = async () => {
    if (!newCampaign.testRecipient) {
      toast.error("Please enter a test recipient email");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketing/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newCampaign,
          testRecipient: newCampaign.testRecipient,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
      } else {
        toast.error(data.error || "Failed to send test email");
      }
    } catch {
      toast.error("Network error while sending test email");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Demo Request
  const handleCreateDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDemo.companyName || !newDemo.contactName || !newDemo.email) {
      toast.error("Please provide company, contact name, and email");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/demo-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newDemo),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          "Demo request submitted! Confirmation email automatically sent to " + newDemo.email,
        );
        setNewDemoOpen(false);
        setNewDemo({
          companyName: "",
          contactName: "",
          email: "",
          phone: "",
          companySize: "50-100",
          message: "",
        });
        fetchData();
      } else {
        toast.error(data.error || "Failed to submit demo request");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  // Resend Demo Confirmation Email
  const handleResendDemoConfirmation = async (demo: DemoItem) => {
    setActionLoadingId(demo.id);
    try {
      const res = await fetch(`/api/demo-requests/${demo.id}/resend-email`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          `Confirmation email stating support team will contact them sent to ${demo.email}`,
        );
        fetchData();
      } else {
        toast.error(data.error || "Failed to resend confirmation email");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Convert Demo Request to Tenant
  const handleConvertDemoToTenant = (demo: DemoItem) => {
    const slug = demo.companyName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-");
    setNewTenant({
      name: demo.companyName,
      slug,
      adminEmail: demo.email,
      adminPassword: `Orbita@${Math.random().toString(36).substring(2, 8).toUpperCase()}!`,
      plan: "GROWTH",
      features: ["attendance", "payroll", "leave", "recruitment", "communication"],
      sendWelcomeEmail: true,
    });
    setNewTenantOpen(true);
  };

  // Create Tenant
  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenant.name || !newTenant.slug || !newTenant.adminEmail) {
      toast.error("Please fill in company name, slug, and admin email");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newTenant),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setNewTenantOpen(false);
        fetchData();
      } else {
        toast.error(data.error || "Failed to create tenant");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  // Resend Tenant Credentials
  const handleResendTenantCredentials = async (tenant: TenantItem) => {
    setActionLoadingId(tenant.id);
    try {
      const res = await fetch(`/api/tenants/${tenant.id}/resend-credentials`, {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Login credentials & workspace URL sent to ${tenant.adminEmail}`);
        fetchData();
      } else {
        toast.error(data.error || "Failed to resend credentials");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Add Subscriber
  const handleCreateSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubscriber.email) {
      toast.error("Please provide an email address");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/marketing/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSubscriber),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message);
        setNewSubscriberOpen(false);
        setNewSubscriber({ email: "", name: "", company: "", segment: "LEAD" });
        fetchData();
      } else {
        toast.error(data.error || "Failed to add subscriber");
      }
    } catch {
      toast.error("Network error");
    } finally {
      setSubmitting(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filtered subscribers
  const filteredSubscribers = subscribers.filter((sub) => {
    const matchesSearch =
      sub.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.company.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesAudience = audienceFilter === "ALL" || sub.segment === audienceFilter;
    return matchesSearch && matchesAudience;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Marketing & Growth Hub</h1>
            <Badge variant="secondary" className="bg-primary/10 text-primary font-medium text-xs">
              SMTP Powered
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage email campaigns, automated demo confirmations, tenant onboarding credentials, and lead audiences.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/settings">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              SMTP Settings
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => {
              handleSelectTemplate("product_launch");
              setNewCampaign((c) => ({ ...c, title: "OrbitaHR 2026 Q1 Feature Release" }));
              setCreateCampaignOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Campaign
          </Button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Total Audience / Leads</div>
              <div className="text-lg font-bold text-foreground">{subscribers.length} Contacts</div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Campaigns Broadcasted</div>
              <div className="text-lg font-bold text-foreground">{campaigns.length} Dispatched</div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Average Open Rate</div>
              <div className="text-lg font-bold text-emerald-600">42.8%</div>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted-foreground">Demo Inquiries Captured</div>
              <div className="text-lg font-bold text-foreground">{demos.length} Inquiries</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs Layout */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
          <TabsTrigger value="campaigns" className="gap-1.5 text-xs">
            <Mail className="h-3.5 w-3.5" />
            Campaigns ({campaigns.length})
          </TabsTrigger>
          <TabsTrigger value="demos" className="gap-1.5 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Demo Inquiries ({demos.length})
          </TabsTrigger>
          <TabsTrigger value="tenants" className="gap-1.5 text-xs">
            <Building2 className="h-3.5 w-3.5" />
            Tenants & Credentials ({tenants.length})
          </TabsTrigger>
          <TabsTrigger value="audience" className="gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" />
            Audience & Leads ({subscribers.length})
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-1.5 text-xs">
            <Layers className="h-3.5 w-3.5" />
            Templates ({TEMPLATE_PRESETS.length})
          </TabsTrigger>
        </TabsList>

        {/* ── TAB 1: CAMPAIGNS ────────────────────────────────────────── */}
        <TabsContent value="campaigns" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Email Marketing Campaigns</CardTitle>
                <CardDescription>
                  Broadcast branded announcements, product updates, and webinar invitations.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  handleSelectTemplate("product_launch");
                  setNewCampaign((c) => ({ ...c, title: "OrbitaHR 2026 Q1 Feature Release" }));
                  setCreateCampaignOpen(true);
                }}
                className="gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                New Campaign
              </Button>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : campaigns.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No marketing campaigns yet. Click "New Campaign" to create and broadcast one.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {campaigns.map((camp) => (
                    <div
                      key={camp.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground">{camp.title}</span>
                          <Badge
                            variant="secondary"
                            className={
                              camp.status === "SENT"
                                ? "bg-emerald-500/10 text-emerald-600 text-[10px]"
                                : camp.status === "SCHEDULED"
                                ? "bg-blue-500/10 text-blue-600 text-[10px]"
                                : "bg-muted text-muted-foreground text-[10px]"
                            }
                          >
                            {camp.status}
                          </Badge>
                          <Badge variant="outline" className="text-[10px]">
                            {camp.audience.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          Subject: <span className="text-foreground">{camp.subject}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Sender: {camp.fromName} &lt;{camp.fromEmail}&gt; · Created:{" "}
                          {new Date(camp.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 flex-shrink-0">
                        {camp.status === "SENT" && (
                          <div className="flex items-center gap-3 text-xs">
                            <div className="text-center">
                              <div className="font-bold text-foreground">{camp.recipientCount}</div>
                              <div className="text-[10px] text-muted-foreground">Sent</div>
                            </div>
                            <div className="text-center">
                              <div className="font-bold text-emerald-600">{camp.openedCount}</div>
                              <div className="text-[10px] text-muted-foreground">Opens</div>
                            </div>
                            <div className="text-center">
                              <div className="font-bold text-blue-600">{camp.clickedCount}</div>
                              <div className="text-[10px] text-muted-foreground">Clicks</div>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 text-xs"
                            onClick={() => {
                              setPreviewCampaign(camp);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Preview
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 2: DEMO REQUESTS (USER REQUEST CORE) ──────────────── */}
        <TabsContent value="demos" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Incoming Demo Inquiries & Auto-Confirmation Engine
                </CardTitle>
                <CardDescription>
                  When a prospect requests a demo, an automated confirmation email is immediately sent via SMTP stating the <strong>admin & support team will contact them soon</strong>.
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setNewDemoOpen(true)} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                Submit Test Demo Request
              </Button>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : demos.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No demo requests captured yet. Click "Submit Test Demo Request" to test.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {demos.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between hover:bg-muted/20"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground text-sm">
                            {item.contactName}
                          </span>
                          <span className="text-xs text-muted-foreground font-medium">
                            at {item.companyName}
                          </span>
                          <Badge
                            variant="secondary"
                            className={
                              item.status === "NEW"
                                ? "bg-amber-500/10 text-amber-600 text-[10px]"
                                : item.status === "SCHEDULED"
                                ? "bg-blue-500/10 text-blue-600 text-[10px]"
                                : "bg-emerald-500/10 text-emerald-600 text-[10px]"
                            }
                          >
                            {item.status}
                          </Badge>
                          {item.confirmationEmailSent && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/30 text-emerald-600 bg-emerald-50/50 text-[10px] gap-1"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              User Confirmation Emailed
                            </Badge>
                          )}
                        </div>

                        <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                          <span>Email: <strong className="text-foreground font-mono">{item.email}</strong></span>
                          {item.phone && <span>Phone: <strong className="text-foreground">{item.phone}</strong></span>}
                          {item.companySize && <span>Size: <strong className="text-foreground">{item.companySize} emp</strong></span>}
                          <span>Received: {new Date(item.createdAt).toLocaleString()}</span>
                        </div>

                        {item.message && (
                          <div className="text-xs text-muted-foreground italic bg-muted/40 p-2 rounded mt-1">
                            &ldquo;{item.message}&rdquo;
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1 text-xs"
                          disabled={actionLoadingId === item.id}
                          onClick={() => handleResendDemoConfirmation(item)}
                        >
                          {actionLoadingId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Send className="h-3 w-3" />
                          )}
                          Resend Confirmation
                        </Button>

                        <Button
                          size="sm"
                          className="h-8 gap-1 text-xs bg-purple-600 hover:bg-purple-700 text-white"
                          onClick={() => handleConvertDemoToTenant(item)}
                        >
                          <Building2 className="h-3 w-3" />
                          Convert to Tenant
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 3: TENANTS & CREDENTIALS DELIVERY (USER REQUEST CORE) ── */}
        <TabsContent value="tenants" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-purple-600" />
                  Organization Tenants & Initial Credentials Dispatch
                </CardTitle>
                <CardDescription>
                  When creating a new tenant organization, automatically send the administrator their workspace URL, login email, and initial password via SMTP.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setNewTenant({
                    name: "",
                    slug: "",
                    adminEmail: "",
                    adminPassword: `Orbita@${Math.random().toString(36).substring(2, 8).toUpperCase()}!`,
                    plan: "GROWTH",
                    features: ["attendance", "payroll", "leave", "recruitment", "communication"],
                    sendWelcomeEmail: true,
                  });
                  setNewTenantOpen(true);
                }}
                className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Provision New Tenant
              </Button>
            </CardHeader>

            <CardContent>
              {loading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : tenants.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No tenant workspaces provisioned yet. Click "Provision New Tenant" to create one.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {tenants.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground text-sm">{t.name}</span>
                          <span className="text-xs font-mono text-muted-foreground">
                            ({t.slug}.orbitahr.app)
                          </span>
                          <Badge
                            variant="secondary"
                            className="bg-purple-500/10 text-purple-600 text-[10px]"
                          >
                            {t.plan}
                          </Badge>
                          {t.credentialsSent && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/30 text-emerald-600 bg-emerald-50/50 text-[10px] gap-1"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Credentials Emailed
                            </Badge>
                          )}
                        </div>

                        <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                          <span>Admin: <strong className="text-foreground font-mono">{t.adminEmail}</strong></span>
                          <span>Provisioned: {new Date(t.createdAt).toLocaleDateString()}</span>
                          {t.lastPasswordSent && (
                            <span className="flex items-center gap-1 font-mono text-[11px] bg-muted/60 px-1.5 py-0.5 rounded">
                              Pass: {t.lastPasswordSent}
                              <button
                                onClick={() => copyToClipboard(t.lastPasswordSent!, t.id)}
                                className="text-muted-foreground hover:text-foreground ml-1"
                              >
                                {copiedId === t.id ? (
                                  <Check className="h-3 w-3 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 flex-wrap">
                          <span>Included modules:</span>
                          {t.features.map((f) => (
                            <span
                              key={f}
                              className="inline-block bg-muted px-1.5 py-0.5 rounded text-[10px] font-medium"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1 text-xs"
                          disabled={actionLoadingId === t.id}
                          onClick={() => handleResendTenantCredentials(t)}
                        >
                          {actionLoadingId === t.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <KeyRound className="h-3 w-3 text-purple-600" />
                          )}
                          Resend Credentials Email
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 4: AUDIENCE & LEADS ─────────────────────────────────── */}
        <TabsContent value="audience" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
              <div>
                <CardTitle className="text-base">Audience Directory & Lead Database</CardTitle>
                <CardDescription>
                  Subscribers, demo requesters, and tenant admins eligible for email marketing campaigns.
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => setNewSubscriberOpen(true)} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Add Subscriber
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Search & Segment Filters */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative max-w-sm flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, email, or company..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 text-xs pl-8"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Filter className="h-3 w-3" />
                    Segment:
                  </span>
                  {(["ALL", "DEMO_REQUEST", "TENANT_ADMIN", "LEAD", "NEWSLETTER"] as const).map(
                    (seg) => (
                      <Button
                        key={seg}
                        variant={audienceFilter === seg ? "default" : "outline"}
                        size="sm"
                        className="h-7 text-xs px-2.5"
                        onClick={() => setAudienceFilter(seg)}
                      >
                        {seg.replace(/_/g, " ")}
                      </Button>
                    ),
                  )}
                </div>
              </div>

              {/* Table */}
              {loading ? (
                <div className="flex h-32 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : filteredSubscribers.length === 0 ? (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  No subscribers match your search filter.
                </div>
              ) : (
                <div className="divide-y divide-border overflow-hidden rounded-md border border-border text-sm">
                  {filteredSubscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-muted/20"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{sub.name}</span>
                          <span className="text-xs text-muted-foreground">({sub.company})</span>
                          <Badge
                            variant="secondary"
                            className={
                              sub.segment === "DEMO_REQUEST"
                                ? "bg-amber-500/10 text-amber-600 text-[10px]"
                                : sub.segment === "TENANT_ADMIN"
                                ? "bg-purple-500/10 text-purple-600 text-[10px]"
                                : "bg-blue-500/10 text-blue-600 text-[10px]"
                            }
                          >
                            {sub.segment.replace(/_/g, " ")}
                          </Badge>
                        </div>
                        <div className="text-xs font-mono text-muted-foreground">{sub.email}</div>
                      </div>

                      <div className="flex items-center gap-3 text-xs flex-shrink-0">
                        <span className="text-muted-foreground">
                          Added: {new Date(sub.addedAt).toLocaleDateString()}
                        </span>
                        <Badge
                          variant="outline"
                          className="border-emerald-500/30 text-emerald-600 bg-emerald-50/50 text-[10px]"
                        >
                          {sub.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── TAB 5: TEMPLATES GALLERY ───────────────────────────────── */}
        <TabsContent value="templates" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {TEMPLATE_PRESETS.map((tpl) => (
              <Card key={tpl.id} className="flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="text-base">{tpl.name}</CardTitle>
                  <CardDescription className="line-clamp-2 text-xs">
                    {tpl.previewText}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="rounded-md border border-border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
                    <div>
                      <strong className="text-foreground">Default Subject:</strong> {tpl.subject}
                    </div>
                  </div>
                </CardContent>
                <div className="p-4 pt-0 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => {
                      setPreviewCampaign({
                        id: tpl.id,
                        title: tpl.name,
                        subject: tpl.subject,
                        previewText: tpl.previewText,
                        contentHtml: tpl.html,
                        fromName: "OrbitaHR Marketing",
                        fromEmail: "updates@orbitahr.app",
                        audience: "ALL_LEADS",
                        status: "DRAFT",
                        templateId: tpl.id,
                        recipientCount: 1,
                        deliveredCount: 0,
                        openedCount: 0,
                        clickedCount: 0,
                        createdAt: new Date().toISOString(),
                      });
                    }}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => {
                      handleSelectTemplate(tpl.id);
                      setNewCampaign((c) => ({ ...c, title: tpl.name }));
                      setCreateCampaignOpen(true);
                    }}
                  >
                    Use in Campaign
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* ── MODAL: CREATE CAMPAIGN ──────────────────────────────────── */}
      <Dialog open={createCampaignOpen} onOpenChange={setCreateCampaignOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              Create & Broadcast Marketing Campaign
            </DialogTitle>
            <DialogDescription>
              Draft your email campaign and send immediately via your verified SMTP mailer.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="camp-title">Internal Campaign Title *</Label>
                <Input
                  id="camp-title"
                  placeholder="e.g. Q1 Product Release Announcement"
                  value={newCampaign.title}
                  onChange={(e) => setNewCampaign((c) => ({ ...c, title: e.target.value }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="camp-audience">Target Audience *</Label>
                <select
                  id="camp-audience"
                  value={newCampaign.audience}
                  onChange={(e) => setNewCampaign((c) => ({ ...c, audience: e.target.value }))}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="ALL_LEADS">All Leads & Demo Requesters</option>
                  <option value="DEMO_REQUESTERS">Demo Requesters Only</option>
                  <option value="TENANT_ADMINS">Active Tenant Administrators</option>
                  <option value="NEWSLETTER">Newsletter Subscribers</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-subject">Email Subject Line *</Label>
              <Input
                id="camp-subject"
                placeholder="Compelling subject line..."
                value={newCampaign.subject}
                onChange={(e) => setNewCampaign((c) => ({ ...c, subject: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-preview">Preheader / Preview Text</Label>
              <Input
                id="camp-preview"
                placeholder="Short snippet visible in inbox preview..."
                value={newCampaign.previewText}
                onChange={(e) => setNewCampaign((c) => ({ ...c, previewText: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-template">Preset Template</Label>
              <div className="flex gap-2">
                {TEMPLATE_PRESETS.map((t) => (
                  <Button
                    key={t.id}
                    type="button"
                    variant={newCampaign.templateId === t.id ? "default" : "outline"}
                    size="sm"
                    className="text-xs flex-1"
                    onClick={() => handleSelectTemplate(t.id)}
                  >
                    {t.name}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="camp-html">Email Body HTML / Content *</Label>
              <Textarea
                id="camp-html"
                rows={6}
                value={newCampaign.contentHtml}
                onChange={(e) => setNewCampaign((c) => ({ ...c, contentHtml: e.target.value }))}
                className="font-mono text-xs"
              />
            </div>

            <div className="rounded-lg border border-border p-3 bg-muted/20 space-y-2">
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5 text-primary" />
                Send Test Email First
              </div>
              <div className="flex gap-2">
                <Input
                  placeholder="your.email@company.com"
                  size={1}
                  className="h-8 text-xs flex-1"
                  value={newCampaign.testRecipient}
                  onChange={(e) => setNewCampaign((c) => ({ ...c, testRecipient: e.target.value }))}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={handleSendCampaignTest}
                  disabled={submitting}
                >
                  Send Test
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCreateCampaignOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              onClick={() => handleCreateCampaign("DRAFT")}
              disabled={submitting}
            >
              Save as Draft
            </Button>
            <Button
              onClick={() => handleCreateCampaign("SENT")}
              disabled={submitting}
              className="gap-1.5"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Broadcast via SMTP Now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: SUBMIT DEMO REQUEST ───────────────────────────────── */}
      <Dialog open={newDemoOpen} onOpenChange={setNewDemoOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateDemo}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Submit Demo Request
              </DialogTitle>
              <DialogDescription>
                Test the automated confirmation mailing workflow. Submitting triggers an email confirming the inquiry and stating the support team will follow up soon.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3">
              <div className="space-y-1">
                <Label htmlFor="demo-company">Company Name *</Label>
                <Input
                  id="demo-company"
                  placeholder="e.g. Apex Tech Solutions"
                  value={newDemo.companyName}
                  onChange={(e) => setNewDemo((d) => ({ ...d, companyName: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="demo-contact">Contact Name *</Label>
                <Input
                  id="demo-contact"
                  placeholder="e.g. Sarah Jenkins"
                  value={newDemo.contactName}
                  onChange={(e) => setNewDemo((d) => ({ ...d, contactName: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="demo-email">Work Email *</Label>
                <Input
                  id="demo-email"
                  type="email"
                  placeholder="sarah@company.com"
                  value={newDemo.email}
                  onChange={(e) => setNewDemo((d) => ({ ...d, email: e.target.value }))}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="demo-phone">Phone (Optional)</Label>
                  <Input
                    id="demo-phone"
                    placeholder="+1 (555) 000-0000"
                    value={newDemo.phone}
                    onChange={(e) => setNewDemo((d) => ({ ...d, phone: e.target.value }))}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="demo-size">Team Size</Label>
                  <select
                    id="demo-size"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={newDemo.companySize}
                    onChange={(e) => setNewDemo((d) => ({ ...d, companySize: e.target.value }))}
                  >
                    <option value="1-50">1-50 employees</option>
                    <option value="50-200">50-200 employees</option>
                    <option value="200-1000">200-1000 employees</option>
                    <option value="1000+">1000+ employees</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="demo-msg">Specific Needs or Questions</Label>
                <Textarea
                  id="demo-msg"
                  rows={2}
                  placeholder="Interested in payroll, biometric check-in, etc."
                  value={newDemo.message}
                  onChange={(e) => setNewDemo((d) => ({ ...d, message: e.target.value }))}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setNewDemoOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="gap-1.5">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit & Auto-Send Email
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: CREATE TENANT & SEND CREDENTIALS ─────────────────── */}
      <Dialog open={newTenantOpen} onOpenChange={setNewTenantOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateTenant}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-purple-600" />
                Provision Organization Tenant
              </DialogTitle>
              <DialogDescription>
                Create a dedicated workspace and automatically transmit administrator credentials to their inbox.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3">
              <div className="space-y-1">
                <Label htmlFor="tenant-name">Company / Organization Name *</Label>
                <Input
                  id="tenant-name"
                  placeholder="e.g. Apex Global Logistics"
                  value={newTenant.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const slug = name.toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
                    setNewTenant((t) => ({ ...t, name, slug }));
                  }}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tenant-slug">Subdomain / Slug *</Label>
                <div className="flex items-center">
                  <Input
                    id="tenant-slug"
                    placeholder="apex-global"
                    value={newTenant.slug}
                    onChange={(e) => setNewTenant((t) => ({ ...t, slug: e.target.value }))}
                    className="rounded-r-none font-mono"
                    required
                  />
                  <span className="flex h-10 items-center rounded-r-md border border-l-0 border-input bg-muted px-3 text-xs text-muted-foreground">
                    .orbitahr.app
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tenant-admin-email">Admin Email *</Label>
                <Input
                  id="tenant-admin-email"
                  type="email"
                  placeholder="admin@company.com"
                  value={newTenant.adminEmail}
                  onChange={(e) => setNewTenant((t) => ({ ...t, adminEmail: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label htmlFor="tenant-admin-password">Initial Admin Password</Label>
                  <button
                    type="button"
                    onClick={() =>
                      setNewTenant((t) => ({
                        ...t,
                        adminPassword: `Orbita@${Math.random().toString(36).substring(2, 8).toUpperCase()}!`,
                      }))
                    }
                    className="text-xs text-primary hover:underline"
                  >
                    Regenerate
                  </button>
                </div>
                <Input
                  id="tenant-admin-password"
                  value={newTenant.adminPassword}
                  onChange={(e) => setNewTenant((t) => ({ ...t, adminPassword: e.target.value }))}
                  className="font-mono text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tenant-plan">Subscription Plan</Label>
                <select
                  id="tenant-plan"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newTenant.plan}
                  onChange={(e) =>
                    setNewTenant((t) => ({
                      ...t,
                      plan: e.target.value as "STARTER" | "GROWTH" | "ENTERPRISE",
                    }))
                  }
                >
                  <option value="STARTER">Starter Tier</option>
                  <option value="GROWTH">Growth Tier (Recommended)</option>
                  <option value="ENTERPRISE">Enterprise Tier</option>
                </select>
              </div>

              {/* Checkbox: Auto-Send Credentials */}
              <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-3 flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="tenant-send-welcome"
                  checked={newTenant.sendWelcomeEmail}
                  onChange={(e) =>
                    setNewTenant((t) => ({ ...t, sendWelcomeEmail: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                />
                <label htmlFor="tenant-send-welcome" className="text-xs text-purple-900 cursor-pointer">
                  <strong>Send credentials email via SMTP immediately</strong>
                  <p className="text-purple-700 mt-0.5">
                    Transmits workspace URL, admin email, and temporary password to {newTenant.adminEmail || "admin"}.
                  </p>
                </label>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setNewTenantOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="gap-1.5 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Provision & Send Credentials
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: ADD SUBSCRIBER ───────────────────────────────────── */}
      <Dialog open={newSubscriberOpen} onOpenChange={setNewSubscriberOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateSubscriber}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Add Lead or Subscriber
              </DialogTitle>
              <DialogDescription>
                Add a contact to your marketing audience list for future campaign broadcasts.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3">
              <div className="space-y-1">
                <Label htmlFor="sub-email">Email Address *</Label>
                <Input
                  id="sub-email"
                  type="email"
                  placeholder="contact@company.com"
                  value={newSubscriber.email}
                  onChange={(e) => setNewSubscriber((s) => ({ ...s, email: e.target.value }))}
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sub-name">Full Name</Label>
                <Input
                  id="sub-name"
                  placeholder="e.g. John Doe"
                  value={newSubscriber.name}
                  onChange={(e) => setNewSubscriber((s) => ({ ...s, name: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sub-company">Company</Label>
                <Input
                  id="sub-company"
                  placeholder="e.g. Acme Corp"
                  value={newSubscriber.company}
                  onChange={(e) => setNewSubscriber((s) => ({ ...s, company: e.target.value }))}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="sub-segment">Audience Segment</Label>
                <select
                  id="sub-segment"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newSubscriber.segment}
                  onChange={(e) => setNewSubscriber((s) => ({ ...s, segment: e.target.value }))}
                >
                  <option value="LEAD">General Lead</option>
                  <option value="DEMO_REQUEST">Demo Requester</option>
                  <option value="TENANT_ADMIN">Tenant Admin</option>
                  <option value="NEWSLETTER">Newsletter Subscriber</option>
                </select>
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setNewSubscriberOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save Contact
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── MODAL: EMAIL PREVIEW ────────────────────────────────────── */}
      <Dialog open={Boolean(previewCampaign)} onOpenChange={() => setPreviewCampaign(null)}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="text-base flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" />
                Email Preview: {previewCampaign?.title}
              </DialogTitle>

              <div className="flex items-center gap-1 border border-border rounded-md p-0.5">
                <Button
                  variant={previewDevice === "desktop" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setPreviewDevice("desktop")}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant={previewDevice === "mobile" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setPreviewDevice("mobile")}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <DialogDescription className="text-xs">
              Sender: <strong>{previewCampaign?.fromName}</strong> &lt;{previewCampaign?.fromEmail}&gt; · Subject: <strong>{previewCampaign?.subject}</strong>
            </DialogDescription>
          </DialogHeader>

          {previewCampaign && (
            <div className="py-2 flex justify-center bg-muted/30 rounded-lg p-4">
              <div
                className={`bg-white rounded-lg shadow-sm border border-border overflow-hidden transition-all ${
                  previewDevice === "mobile" ? "w-[360px]" : "w-full max-w-[620px]"
                }`}
              >
                {/* Simulated Email Header */}
                <div className="bg-slate-900 p-6 text-center text-white">
                  <div className="inline-flex items-center gap-2">
                    <div className="h-7 w-7 bg-blue-600 rounded flex items-center justify-center font-bold text-sm">
                      O
                    </div>
                    <span className="font-bold text-base tracking-tight">OrbitaHR</span>
                  </div>
                </div>

                {/* Simulated Content */}
                <div className="p-6 text-slate-800 space-y-4 text-sm">
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">
                    {previewCampaign.subject}
                  </h2>
                  <div
                    className="text-slate-600 leading-relaxed text-sm prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: previewCampaign.contentHtml }}
                  />
                  <div className="pt-4 text-center">
                    <button className="bg-blue-600 text-white font-medium text-xs px-5 py-2.5 rounded-lg shadow-sm">
                      Explore OrbitaHR Features →
                    </button>
                  </div>
                </div>

                {/* Simulated Footer */}
                <div className="bg-slate-50 border-t border-slate-100 p-4 text-center text-[11px] text-slate-400">
                  Sent via OrbitaHR Marketing Hub.<br />
                  <span className="underline">Unsubscribe</span> · <span className="underline">Manage Preferences</span>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewCampaign(null)}>
              Close Preview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
