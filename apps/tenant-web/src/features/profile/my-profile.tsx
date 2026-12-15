"use client";

import * as React from "react";
import { ModuleScaffold } from "@/components/shared/module-scaffold";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/shared/password-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  UserCircle,
  Camera,
  Loader2,
  Mail,
  Building2,
  Briefcase,
  MapPin,
  CalendarDays,
  Users,
  Lock,
  Landmark,
  HeartPulse,
  Globe,
  Github,
  Linkedin,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { authApi, type User } from "@/lib/api/auth";
import { uploadsApi } from "@/lib/api/uploads";
import { useAuthStore, useUser } from "@/lib/stores/auth-store";
import { usePermission } from "@/hooks/use-permission";
import { getRoleDisplayName } from "@/lib/role-utils";
import { openEditSheet } from "@/lib/orbita/action-registry";

/* ----------------------------------------------------------------------------
 * My Profile — self-service page, available to every logged-in user.
 * The record can never be deleted from here; it can only be edited, and only
 * the fields the caller's OWN employee-module field permissions allow.
 * Mirrors the server rule in authController: an employee:edit grant's field
 * rule governs editability, otherwise the employee:view rule does; no grant
 * at all means the self-service fields stay open.
 * -------------------------------------------------------------------------- */

/** Catalog field ids that gate each editable profile section. */
const GATED = {
  phone: "phone",
  address: "address",
  birthday: "birthday",
  emergency: "emergency_contact",
  bank: "bank_details",
} as const;

type FormState = {
  name: string;
  phone: string;
  address: string;
  dateOfBirth: string;
  bio: string;
  linkedinUrl: string;
  githubUrl: string;
  websiteUrl: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
  bankAccountNumber: string;
  bankName: string;
  bankBranchCode: string;
};

function toForm(u: User | null): FormState {
  return {
    name: u ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : "",
    phone: u?.phone ?? "",
    address: u?.address ?? "",
    dateOfBirth: u?.dateOfBirth ? String(u.dateOfBirth).slice(0, 10) : "",
    bio: u?.bio ?? "",
    linkedinUrl: u?.linkedinUrl ?? "",
    githubUrl: u?.githubUrl ?? "",
    websiteUrl: u?.websiteUrl ?? "",
    emergencyContactName: u?.emergencyContactName ?? "",
    emergencyContactPhone: u?.emergencyContactPhone ?? "",
    emergencyContactRelation: u?.emergencyContactRelation ?? "",
    bankAccountNumber: u?.bankAccountNumber ?? "",
    bankName: u?.bankName ?? "",
    bankBranchCode: u?.bankBranchCode ?? "",
  };
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function MyProfileModule() {
  const user = useUser();
  const viewPerm = usePermission("employee", "view");
  const editPerm = usePermission("employee", "edit");

  // Matches the server's fallback: a user with no employee:view grant at all
  // gets the open rule for their own record (self-service default). A role that
  // hides other people's bank details never hides the viewer's own.
  const canSee = React.useCallback(
    (field: string) =>
      !viewPerm.allowed ||
      viewPerm.visibleFields.includes(field) ||
      (field === GATED.bank && viewPerm.scope !== "own"),
    [viewPerm],
  );
  const canEdit = React.useCallback(
    (field: string) => (editPerm.allowed ? editPerm.visibleFields.includes(field) : canSee(field)),
    [editPerm, canSee],
  );

  const [form, setForm] = React.useState<FormState>(() => toForm(user));
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Re-sync the form when the profile refreshes (e.g. after init or save).
  const userId = user?.id;
  React.useEffect(() => {
    setForm(toForm(useAuthStore.getState().user));
  }, [userId]);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  if (!user) return null;

  const displayName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email;
  const roleLabel = user.roleName || getRoleDisplayName(user.role);

  const handleSave = async () => {
    const updates: Record<string, unknown> = {
      name: form.name.trim() || displayName,
      bio: form.bio,
      linkedinUrl: form.linkedinUrl,
      githubUrl: form.githubUrl,
      websiteUrl: form.websiteUrl,
    };
    if (canEdit(GATED.phone)) updates.phone = form.phone;
    if (canEdit(GATED.address)) updates.address = form.address;
    if (canEdit(GATED.birthday) && form.dateOfBirth) updates.dateOfBirth = form.dateOfBirth;
    if (canEdit(GATED.emergency)) {
      updates.emergencyContactName = form.emergencyContactName;
      updates.emergencyContactPhone = form.emergencyContactPhone;
      updates.emergencyContactRelation = form.emergencyContactRelation;
    }
    if (canEdit(GATED.bank)) {
      updates.bankAccountNumber = form.bankAccountNumber;
      updates.bankName = form.bankName;
      updates.bankBranchCode = form.bankBranchCode;
    }

    setSaving(true);
    try {
      const res = await authApi.updateProfile(updates);
      if (res.success && res.data) {
        useAuthStore.setState({ user: res.data });
        setForm(toForm(res.data));
        toast.success("Profile updated");
      } else {
        toast.error(res.message || "Could not update your profile");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update your profile");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadsApi.upload(file, "avatars");
      if (!uploaded.success || !uploaded.data) throw new Error(uploaded.message || "Upload failed");
      const res = await authApi.updateProfile({ avatarUrl: uploaded.data.url });
      if (res.success && res.data) {
        useAuthStore.setState({ user: res.data });
        toast.success("Photo updated");
      } else {
        throw new Error(res.message || "Could not save your photo");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update your photo");
    } finally {
      setUploading(false);
    }
  };

  return (
    <ModuleScaffold>
      <div className="space-y-6">
        <PageHeader
        title="My Profile"
        description="Your personal information — edit what your permissions allow."
        icon={<UserCircle className="h-5 w-5" />}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "My Profile" }]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* ── Identity / employment summary (read-only) ─────────────── */}
        <div className="space-y-6">
          <Card>
            <CardContent className="flex flex-col items-center gap-3 pt-6 text-center">
              <div className="relative">
                <Avatar name={displayName} src={user.avatarUrl ?? undefined} size="xl" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  title="Change photo"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-muted-foreground shadow-sm transition-colors hover:text-foreground"
                >
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarFile} />
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">{displayName}</p>
                <p className="text-sm text-muted-foreground">{user.jobTitle || user.position?.title || ""}</p>
              </div>
              {roleLabel && <Badge variant="default">{roleLabel}</Badge>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Employment</CardTitle>
              <CardDescription>Managed by HR — not editable here.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <InfoRow icon={Mail} label="Email" value={user.email} />
              <InfoRow icon={Building2} label="Department" value={user.department?.name} />
              <InfoRow icon={Briefcase} label="Position" value={user.position?.title || user.jobTitle} />
              <InfoRow
                icon={Users}
                label="Manager"
                value={user.manager ? `${user.manager.firstName} ${user.manager.lastName}`.trim() : undefined}
              />
              <InfoRow icon={MapPin} label="Location" value={user.location} />
              <InfoRow icon={CalendarDays} label="Start date" value={formatDate(user.hireDate)} />
            </CardContent>
          </Card>

          {user.isPlaceholderOwner && user.employeeId && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Do you work here too?</CardTitle>
                <CardDescription>
                  This is the workspace&apos;s admin login, so it isn&apos;t listed in Employees, the org chart or headcounts.
                  Add your real job title and department to be listed like everyone else.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEditSheet("create-employee", user.employeeId!, "employees", { title: "Add your details" })}
                >
                  Add my details
                </Button>
              </CardContent>
            </Card>
          )}

          <ChangePasswordCard />
        </div>

        {/* ── Editable sections ─────────────────────────────────────── */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Personal information</CardTitle>
              <CardDescription>Only fields your permissions allow are editable.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name">
                  <Input value={form.name} onChange={set("name")} placeholder="Your name" />
                </Field>
                {canSee(GATED.phone) && (
                  <Field label="Phone" locked={!canEdit(GATED.phone)}>
                    <Input value={form.phone} onChange={set("phone")} disabled={!canEdit(GATED.phone)} placeholder="+92 300 0000000" />
                  </Field>
                )}
                {canSee(GATED.birthday) && (
                  <Field label="Date of birth" locked={!canEdit(GATED.birthday)}>
                    <Input type="date" value={form.dateOfBirth} onChange={set("dateOfBirth")} disabled={!canEdit(GATED.birthday)} />
                  </Field>
                )}
                {canSee(GATED.address) && (
                  <Field label="Home address" locked={!canEdit(GATED.address)} className="sm:col-span-2">
                    <Input value={form.address} onChange={set("address")} disabled={!canEdit(GATED.address)} placeholder="Street, city, country" />
                  </Field>
                )}
              </div>
              <Separator />
              <Field label="Bio">
                <Textarea value={form.bio} onChange={set("bio")} rows={3} placeholder="A short introduction about yourself" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="LinkedIn" icon={Linkedin}>
                  <Input value={form.linkedinUrl} onChange={set("linkedinUrl")} placeholder="https://linkedin.com/in/…" />
                </Field>
                <Field label="GitHub" icon={Github}>
                  <Input value={form.githubUrl} onChange={set("githubUrl")} placeholder="https://github.com/…" />
                </Field>
                <Field label="Website" icon={Globe}>
                  <Input value={form.websiteUrl} onChange={set("websiteUrl")} placeholder="https://…" />
                </Field>
              </div>
            </CardContent>
          </Card>

          {canSee(GATED.emergency) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <HeartPulse className="h-4 w-4 text-muted-foreground" /> Emergency contact
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <Field label="Name" locked={!canEdit(GATED.emergency)}>
                  <Input value={form.emergencyContactName} onChange={set("emergencyContactName")} disabled={!canEdit(GATED.emergency)} />
                </Field>
                <Field label="Phone" locked={!canEdit(GATED.emergency)}>
                  <Input value={form.emergencyContactPhone} onChange={set("emergencyContactPhone")} disabled={!canEdit(GATED.emergency)} />
                </Field>
                <Field label="Relation" locked={!canEdit(GATED.emergency)}>
                  <Input value={form.emergencyContactRelation} onChange={set("emergencyContactRelation")} disabled={!canEdit(GATED.emergency)} placeholder="Spouse, parent…" />
                </Field>
              </CardContent>
            </Card>
          )}

          {canSee(GATED.bank) && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Landmark className="h-4 w-4 text-muted-foreground" /> Bank details
                </CardTitle>
                <CardDescription>Used for payroll disbursement.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <Field label="Account number" locked={!canEdit(GATED.bank)}>
                  <Input value={form.bankAccountNumber} onChange={set("bankAccountNumber")} disabled={!canEdit(GATED.bank)} />
                </Field>
                <Field label="Bank" locked={!canEdit(GATED.bank)}>
                  <Input value={form.bankName} onChange={set("bankName")} disabled={!canEdit(GATED.bank)} />
                </Field>
                <Field label="Branch code" locked={!canEdit(GATED.bank)}>
                  <Input value={form.bankBranchCode} onChange={set("bankBranchCode")} disabled={!canEdit(GATED.bank)} />
                </Field>
              </CardContent>
            </Card>
          )}

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving} className="min-w-32">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </div>
        </div>
      </div>
      </div>
    </ModuleScaffold>
  );
}

/* ── Small building blocks ─────────────────────────────────────────── */

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate font-medium">{value || "—"}</span>
    </div>
  );
}

function Field({
  label,
  icon: Icon,
  locked,
  className,
  children,
}: {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  locked?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  // Tie the label to its input so clicking it focuses the field and screen readers name it.
  const autoId = React.useId();
  const child = React.isValidElement<{ id?: string }>(children) ? children : null;
  const inputId = child?.props.id ?? autoId;
  return (
    <div className={className}>
      <Label htmlFor={child ? inputId : undefined} className="mb-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
        {Icon && <Icon className="h-3.5 w-3.5" />}
        {label}
        {locked && (
          <span title="Your role doesn't allow editing this field">
            <ShieldAlert className="h-3 w-3 text-muted-foreground/70" />
          </span>
        )}
      </Label>
      {child && !child.props.id ? React.cloneElement(child, { id: inputId }) : children}
    </div>
  );
}

function ChangePasswordCard() {
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const submit = async () => {
    if (!current || !next) {
      toast.error("Enter your current and new password");
      return;
    }
    if (next !== confirm) {
      toast.error("New passwords don't match");
      return;
    }
    setBusy(true);
    try {
      const res = await authApi.changePassword(current, next);
      if (res.success) {
        toast.success("Password changed");
        setCurrent("");
        setNext("");
        setConfirm("");
      } else {
        toast.error(res.message || "Could not change password");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Lock className="h-4 w-4 text-muted-foreground" /> Password
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <PasswordInput autoComplete="current-password" placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <PasswordInput autoComplete="new-password" placeholder="New password" value={next} onChange={(e) => setNext(e.target.value)} />
        <PasswordInput autoComplete="new-password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button variant="outline" className="w-full" onClick={submit} disabled={busy}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Update password
        </Button>
      </CardContent>
    </Card>
  );
}
