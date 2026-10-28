import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import { getSubscribers, addSubscriber } from "@/lib/email/service";

export async function GET() {
  const denied = await requireSettingsPermission("view");
  if (denied) return denied;
  try {
    const subs = getSubscribers();
    return NextResponse.json({
      success: true,
      data: subs,
      total: subs.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load subscribers";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const body = await req.json();

    if (!body.email) {
      return NextResponse.json({ success: false, error: "Email is required" }, { status: 400 });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return NextResponse.json({ success: false, error: "Invalid email format" }, { status: 400 });
    }

    const sub = addSubscriber({
      email: body.email,
      name: body.name || body.email.split("@")[0],
      company: body.company || "General Lead",
      segment: body.segment || "LEAD",
    });

    return NextResponse.json(
      {
        success: true,
        message: `Subscriber ${sub.email} added to audience.`,
        data: sub,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to add subscriber";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
