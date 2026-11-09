import { NextRequest, NextResponse } from 'next/server';
export async function proxy(request: NextRequest) {
    const path = request.nextUrl.pathname;
    if (path === '/' || path.includes('.') || /^\/(api|_next|website-cms|admin|dashboard|login|auth|settings|smtp-mailing|tenants|marketing|demo-requests)(\/|$)/.test(path))
        return NextResponse.next();
    try {
        const origin = process.env.PLATFORM_API_URL ?? 'http://localhost:4001';
        const response = await fetch(`${origin}/api/public/content/redirect?path=${encodeURIComponent(path)}`, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
        if (response.ok) {
            const data = (await response.json()).data;
            if (data?.destination?.startsWith('/') && !data.destination.startsWith('//') && [301, 302, 307, 308].includes(data.statusCode))
                return NextResponse.redirect(new URL(data.destination, request.url), data.statusCode);
        }
    }
    catch { /* An unavailable redirect service does not take existing pages offline. */ }
    return NextResponse.next();
}
export const config = { matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'] };
