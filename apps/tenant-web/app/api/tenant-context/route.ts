import { NextResponse } from 'next/server'
import { formatTenantSlugForDisplay } from '@/lib/tenant-display-name'
import { getTenantSlugForRequest } from '@/lib/tenant-slug-for-request'

export async function GET() {
  const slug = await getTenantSlugForRequest()
  return NextResponse.json({
    slug,
    displayName: slug ? formatTenantSlugForDisplay(slug) : null,
  })
}
