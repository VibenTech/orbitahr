import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import { getTenantsList, sendTenantCredentials } from "@/lib/email/service";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const tenants = getTenantsList();
    const tenant = tenants.find((t) => t.id === id || t.slug === id);

    if (!tenant) {
      return NextResponse.json({ success: false, error: "Tenant not found" }, { status: 404 });
    }

    await sendTenantCredentials(tenant, body.customPassword);

    return NextResponse.json({
      success: true,
      message: `Workspace login credentials re-sent to ${tenant.adminEmail}`,
      sentAt: tenant.credentialsSentAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to resend credentials";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
