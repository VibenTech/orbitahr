import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import { getDemoRequests, sendDemoConfirmation } from "@/lib/email/service";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const { id } = await params;
    const items = getDemoRequests();
    const demo = items.find((x) => x.id === id);

    if (!demo) {
      return NextResponse.json({ success: false, error: "Demo request not found" }, { status: 404 });
    }

    await sendDemoConfirmation(demo);

    return NextResponse.json({
      success: true,
      message: `Confirmation email re-sent to ${demo.email}`,
      sentAt: demo.confirmationEmailSentAt,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to resend confirmation email";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
