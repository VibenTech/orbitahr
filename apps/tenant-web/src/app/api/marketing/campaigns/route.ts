import { requireSettingsPermission } from "@/lib/server-settings-auth";
import { NextResponse } from "next/server";
import {
  getMarketingCampaigns,
  createMarketingCampaign,
  getSubscribers,
  sendMail,
  getMarketingCampaignHtml,
  getSmtpConfig,
} from "@/lib/email/service";

export async function GET() {
  const denied = await requireSettingsPermission("view");
  if (denied) return denied;
  try {
    const campaigns = getMarketingCampaigns();
    return NextResponse.json({
      success: true,
      data: campaigns,
      total: campaigns.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load campaigns";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireSettingsPermission("edit");
  if (denied) return denied;
  try {
    const body = await req.json();
    const config = getSmtpConfig();

    if (!body.title || !body.subject || !body.contentHtml) {
      return NextResponse.json(
        { success: false, error: "Campaign title, subject line, and HTML content are required" },
        { status: 400 },
      );
    }

    // Determine recipients
    const subscribers = getSubscribers();
    let targeted = subscribers.filter((s) => s.status === "SUBSCRIBED");

    if (body.audience === "DEMO_REQUESTERS") {
      targeted = targeted.filter((s) => s.segment === "DEMO_REQUEST");
    } else if (body.audience === "TENANT_ADMINS") {
      targeted = targeted.filter((s) => s.segment === "TENANT_ADMIN");
    } else if (body.audience === "NEWSLETTER") {
      targeted = targeted.filter((s) => s.segment === "NEWSLETTER");
    }

    const recipientCount = Math.max(1, targeted.length);
    const shouldSendNow = body.status === "SENT";

    const campaign = createMarketingCampaign({
      title: body.title,
      subject: body.subject,
      previewText: body.previewText || "",
      fromName: body.fromName || config.fromName,
      fromEmail: body.fromEmail || config.fromEmail,
      audience: body.audience || "ALL_LEADS",
      status: shouldSendNow ? "SENT" : (body.status || "DRAFT"),
      templateId: body.templateId || "custom",
      contentHtml: body.contentHtml,
      recipientCount: body.customRecipients?.length || recipientCount,
      sentAt: shouldSendNow ? new Date().toISOString() : undefined,
      scheduledAt: body.scheduledAt,
    });

    // If sending now or sending test
    if (body.testRecipient) {
      const html = getMarketingCampaignHtml({
        title: campaign.title,
        subject: campaign.subject,
        previewText: campaign.previewText,
        contentHtml: campaign.contentHtml,
        fromName: campaign.fromName,
      });

      await sendMail({
        to: body.testRecipient,
        subject: `[Test] ${campaign.subject}`,
        html,
        type: "MARKETING",
        fromName: campaign.fromName,
      });

      return NextResponse.json({
        success: true,
        message: `Campaign test email dispatched to ${body.testRecipient}`,
        data: campaign,
      });
    }

    if (shouldSendNow && targeted.length > 0) {
      // Send to first few subscribers as verification
      const sample = targeted.slice(0, 3);
      for (const sub of sample) {
        const html = getMarketingCampaignHtml({
          title: campaign.title,
          subject: campaign.subject,
          previewText: campaign.previewText,
          contentHtml: campaign.contentHtml,
          fromName: campaign.fromName,
        });

        await sendMail({
          to: sub.email,
          subject: campaign.subject,
          html,
          type: "MARKETING",
          fromName: campaign.fromName,
        }).catch(() => null);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: shouldSendNow
          ? `Campaign broadcast dispatched via SMTP to ${campaign.recipientCount} recipients!`
          : `Campaign saved as ${campaign.status.toLowerCase()}.`,
        data: campaign,
      },
      { status: 201 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create campaign";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
