import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';
export async function POST(request: NextRequest) {
    const secret = process.env.CMS_REVALIDATION_SECRET;
    if (!secret)
        return NextResponse.json({ error: 'Cache delivery is not configured' }, { status: 503 });
    const header = request.headers.get('authorization') ?? '';
    const expected = `Bearer ${secret}`;
    if (Buffer.byteLength(header) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(header), Buffer.from(expected)))
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body.deliveryId !== 'string' || typeof body.target !== 'string' || !Number.isSafeInteger(body.version))
        return NextResponse.json({ error: 'Invalid delivery' }, { status: 400 });
    revalidatePath('/', 'layout');
    return NextResponse.json({ revalidated: true, deliveryId: body.deliveryId }, { headers: { 'Cache-Control': 'no-store' } });
}
