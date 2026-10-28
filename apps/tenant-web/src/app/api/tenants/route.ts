import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import { getTenantsList, createTenantItem } from "@/lib/email/service";

export async function GET() {
  const denied = await requireSettingsPermission("view");
  if (denied) return denied;
  try {
    const tenants = getTenantsList();
    return NextResponse.json({
      success: true,
      data: tenants,
      total: tenants.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load tenants";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const body = await req.json();

    if (!body.name || !body.slug || !body.adminEmail) {
      return NextResponse.json(
        { success: false, error: "Company name, slug, and admin email are required" },
        { status: 400 },
      );
    }

    const tenant = createTenantItem({
      name: body.name,
      slug: body.slug,
      adminEmail: body.adminEmail,
      adminPassword: body.adminPassword || `Orbita@${Math.random().toString(36).substring(2, 8).toUpperCase()}!`,
      plan: body.plan || "STARTER",
      features: body.features || ["attendance", "payroll", "leave", "recruitment"],
      sendWelcomeEmail: body.sendWelcomeEmail !== false,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Tenant "${tenant.name}" created successfully! Login credentials dispatched to ${tenant.adminEmail}.`,
        data: tenant,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create tenant";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
