// @ts-expect-error Bun supplies its test APIs at runtime; the app targets Next.js.
import { afterEach, describe, expect, it } from 'bun:test';
import { resolveRobots } from 'next/dist/build/webpack/loaders/metadata/resolve-route-data';
import { GET as llms } from '../app/llms.txt/route';
import robots from '../app/robots';
import sitemap from '../app/sitemap';
import { DEFAULT_CRAWLER_SETTINGS, renderRobotsTxt } from '../lib/crawler-files';
import { brandedTitle, resolveCanonicalUrl } from '../lib/site-config';
import nextConfig from '../next.config.mjs';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
function mockCms(responses: Record<string, unknown>) {
  globalThis.fetch = (async (input: unknown) => {
    const path = new URL(String(input)).pathname.replace('/api/public/content', '');
    return path in responses ? Response.json({ success: true, data: responses[path] }) : new Response('', { status: 503 });
  }) as unknown as typeof fetch;
}

describe('canonical host', () => {
  it('redirects only www to the apex, permanently', async () => {
    const [rule] = await nextConfig.redirects();
    const host = new RegExp(`^${rule.has[0].value}$`);
    expect(host.test('www.orbitahr.app')).toBe(true);
    expect(host.test('orbitahr.app')).toBe(false);
    expect(host.test('acme.orbitahr.app')).toBe(false);
    expect(rule.statusCode).toBe(301);
    expect(rule.destination).toBe('https://orbitahr.app/:path*');
  });
  it('normalizes www, http and relative canonicals and rejects other hosts', () => {
    expect(resolveCanonicalUrl('/')).toBe('https://orbitahr.app/');
    expect(resolveCanonicalUrl('/pricing', 'https://www.orbitahr.app/pricing')).toBe('https://orbitahr.app/pricing');
    expect(resolveCanonicalUrl('/pricing', 'http://orbitahr.app/pricing')).toBe('https://orbitahr.app/pricing');
    expect(resolveCanonicalUrl('/pricing', '/plans')).toBe('https://orbitahr.app/plans');
    expect(resolveCanonicalUrl('/pricing', 'https://example.com/x')).toBe('https://orbitahr.app/pricing');
  });
  it('does not repeat the brand in titles', () => {
    expect(brandedTitle('OrbitaHR | HR, Attendance & Payroll')).toEqual({ absolute: 'OrbitaHR | HR, Attendance & Payroll' });
    expect(brandedTitle('Pricing')).toBe('Pricing');
  });
});

describe('crawler files', () => {
  it('lists only published, indexable, self-canonical pages with real dates', async () => {
    mockCms({
      '': [
        { route: '/', seo: {}, publishedAt: '2026-01-02T00:00:00.000Z' },
        { route: '/hidden', seo: { noIndex: true }, publishedAt: null },
        { route: '/copy', seo: { canonicalUrl: 'https://orbitahr.app/' }, publishedAt: null },
      ],
      '/blog-posts': [{ slug: 'hello', publishedAt: null }],
    });
    expect(await sitemap()).toEqual([
      { url: 'https://orbitahr.app/', lastModified: new Date('2026-01-02T00:00:00.000Z') },
      { url: 'https://orbitahr.app/blog/hello' },
    ]);
  });
  it('falls back to the known routes when the CMS is down', async () => {
    mockCms({});
    expect((await sitemap()).map((item) => item.url)).toContain('https://orbitahr.app/pricing');
  });
  it('escapes XML, lists cover images and dates the blog index by its newest post', async () => {
    mockCms({
      '': [{ route: '/blog', seo: {}, publishedAt: '2026-01-01T00:00:00.000Z' }],
      '/blog-posts': [{ slug: 'hello', publishedAt: '2026-02-01T00:00:00.000Z', coverImageUrl: 'https://cdn.example/a.png?w=1&h=2' }],
    });
    const date = new Date('2026-02-01T00:00:00.000Z');
    expect(await sitemap()).toEqual([
      { url: 'https://orbitahr.app/blog', lastModified: date },
      { url: 'https://orbitahr.app/blog/hello', lastModified: date, images: ['https://cdn.example/a.png?w=1&amp;h=2'] },
    ]);
  });
  it('corrects saved robots rules that hurt indexing and previews the same output', async () => {
    const robotsGroups = [
      { userAgent: '*', allow: ['/'], disallow: ['/api/', '/_next/', '/dashboard/'] },
      { userAgent: 'EmptyBot', allow: [], disallow: [] },
      { userAgent: 'CCBot', allow: [], disallow: ['/'] },
    ];
    mockCms({ '/crawler-settings': { robotsGroups } });
    const result = await robots();
    expect(result.rules).toEqual([
      { userAgent: '*', allow: ['/', '/api/public/content/media/'], disallow: ['/api/'] },
      { userAgent: 'CCBot', allow: [], disallow: ['/'] },
    ]);
    expect(renderRobotsTxt(robotsGroups)).toBe(resolveRobots(result));
  });
  it('writes llms.txt in the llmstxt.org format without duplicates or hidden pages', async () => {
    mockCms({
      '/crawler-settings': { ...DEFAULT_CRAWLER_SETTINGS, llmsDescription: 'One\nworkspace.', llmsLinks: [{ label: 'Pricing', href: '/pricing', description: 'Plans.' }] },
      '': [
        { route: '/pricing', seo: { title: 'Pricing | OrbitaHR' } },
        { route: '/products/payroll', seo: { title: 'Payroll [new] | OrbitaHR', description: 'Run\npayroll.' } },
        { route: '/about', seo: {} },
        { route: '/privacy', seo: { title: 'Privacy Policy' } },
        { route: '/hidden', seo: { noIndex: true } },
      ],
      '/blog-posts': [{ slug: 'hello', title: 'Hello', excerpt: 'Hi.' }],
    });
    const response = await llms();
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe(`# OrbitaHR

> One workspace.

## Key pages

- [Pricing](https://orbitahr.app/pricing): Plans.

## Product features

- [Payroll \\[new\\]](https://orbitahr.app/products/payroll): Run payroll.

## More pages

- [about](https://orbitahr.app/about)

## Blog

- [Hello](https://orbitahr.app/blog/hello): Hi.

## Policies

- [Privacy Policy](https://orbitahr.app/privacy)
`);
  });
  it('still serves a valid llms.txt when the CMS is down', async () => {
    mockCms({});
    expect(await (await llms()).text()).toStartWith('# OrbitaHR\n\n> ');
  });
});
