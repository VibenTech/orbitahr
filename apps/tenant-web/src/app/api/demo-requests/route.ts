import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import {
  getDemoRequests,
  saveDemoRequest,
  updateDemoRequest,
  sendDemoConfirmation,
} from "@/lib/email/service";

export async function GET() {
  const denied = await requireSettingsPermission("view");
  if (denied) return denied;
  try {
    const items = getDemoRequests();
    return NextResponse.json({
      success: true,
      data: items,
      total: items.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load demo requests";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!body.companyName || !body.contactName || !body.email) {
      return NextResponse.json(
        { success: false, error: "Company name, contact name, and email are required" },
        { status: 400 },
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid email address" },
        { status: 400 },
      );
    }

    const created = saveDemoRequest({
      companyName: body.companyName,
      contactName: body.contactName,
      email: body.email,
      phone: body.phone,
      companySize: body.companySize,
      message: body.message,
    });

    return NextResponse.json(
      {
        success: true,
        message: "Demo request received! A confirmation email has been sent to your inbox.",
        data: created,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to submit demo request";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ success: false, error: "Missing ID" }, { status: 400 });
    }

    const updated = updateDemoRequest(body.id, {
      ...(body.status ? { status: body.status } : {}),
      ...(body.notes !== undefined ? { notes: body.notes } : {}),
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: "Demo request not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to update demo request";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
