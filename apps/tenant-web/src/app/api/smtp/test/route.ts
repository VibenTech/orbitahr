import { NextResponse } from "next/server";
import { testSmtpConnection, updateSmtpConfig } from "@/lib/email/service";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    
    // Optionally update config before testing if user provided draft fields
    if (body.host && body.port) {
      updateSmtpConfig({
        host: body.host,
        port: Number(body.port),
        secure: Boolean(body.secure),
        user: body.user,
        ...(body.pass && !body.pass.includes("•••") ? { pass: body.pass } : {}),
        fromEmail: body.fromEmail,
        fromName: body.fromName,
      });
    }

    const recipient = body.recipient || body.testRecipient;
    const result = await testSmtpConnection(recipient);

    return NextResponse.json({
      success: result.success,
      message: result.message,
      logs: result.logs,
      testedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "SMTP test failed";
    return NextResponse.json({
      success: false,
      error: msg,
      logs: [`Handshake failed: ${msg}`],
    }, { status: 500 });
  }
}
