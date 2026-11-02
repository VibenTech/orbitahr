import React from 'react';
// @ts-expect-error Bun supplies its test APIs at runtime; the app targets Next.js.
import { test, expect, mock } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { getWebsiteCmsSeed } from '../lib/cms-seed';
import { originalText, withOriginalLayoutCopy } from '../lib/cms-original-content';
import type { PublishedCmsPage } from '../lib/cms-public';
import snapshots from './original-layout-snapshots.json';

mock.module('next/link', () => ({default: ({children, ...props}: any) => <a {...props}>{children}</a>}));
mock.module('next/image', () => ({default: ({priority, ...props}: any) => <img {...props} />}));
mock.module('next/navigation', () => ({usePathname: () => '/', notFound: () => {throw new Error('not found')}}));
mock.module('@/components/pricing-calculator', () => ({PricingCalculator: () => <div data-test="pricing-calculator" />}));

const slugs = ['about','products','use-cases','pricing','integrations','blog','changelog','security','press','privacy','terms','cookies','gdpr','contact','demo','product-detail','calculator'];
function pageFor(template: string): PublishedCmsPage {
  const slug = template === 'product-detail' ? 'attendance' : template === 'calculator' ? 'pricing' : template;
  const route = template === 'product-detail' ? '/products/attendance' : '/' + slug;
  const seed = getWebsiteCmsSeed({slug, route, title: slug})!;
  return {route, template, ...seed, version: 1, publishedAt: null};
}
export function skeleton(html: string): string {
  return html.replace(/<link[^>]*rel="preload"[^>]*>/g,'').replace(/>[^<]*</g,'><')
    .replace(/ (?:alt|title|aria-label|value|placeholder|dateTime|datetime|href|src)="[^"]*"/g,'')
    .replace(/<!--.*?-->/g,'').replace(/_R_[^\"]+_/g,'_react_id_');
}
for (const template of slugs) {
  test(`${template}: retains the original elements, classes and inline styles`, async () => {
    const Component = (await import(`../components/original-pages/${template}.tsx`)).default;
    const page = pageFor(template);
    const plans = page.content.pricing?.plans.map(p => ({name:p.name,tag:p.tag,perMo:p.monthlyPrice,perAnnualMo:p.annualMonthlyPrice,maxSeats:p.maxSeats,features:p.features,cta:p.cta,href:p.href,featured:p.featured}));
    expect(skeleton(renderToStaticMarkup(<Component page={page} plans={plans} />))).toBe(skeleton((snapshots as Record<string,string>)[template]));
  });
}
test('CMS content overrides leave the restored layout unchanged', async () => {
  const Component = (await import('../components/original-pages/about')).default;
  const published = pageFor('about');
  const draft = structuredClone(published);
  const item = draft.content.sections.find(s=>s.id==='original-layout-copy')!.items![0]!;
  item.body = 'Draft-only content marker';
  const before = renderToStaticMarkup(<Component page={published} />);
  const after = renderToStaticMarkup(<Component page={draft} />);
  expect(after).toContain('Draft-only content marker');
  expect(before).not.toContain('Draft-only content marker');
  expect(skeleton(after)).toBe(skeleton(before));
  expect(withOriginalLayoutCopy(draft.content, draft.route)).toEqual(draft.content);
});
test('existing CMS fields keep their mapping after sections are reordered', async () => {
  const fields = (await import('../lib/cms-original-copy.json')).default.about;
  const entry = Object.entries(fields).find(([,f]) => 'path' in f && String(f.path) === 'sections.@mission.title')!;
  const page = pageFor('about');
  page.content.sections.find(s => s.id==='mission')!.title = 'Edited mission marker';
  page.content.sections.reverse();
  expect(originalText(page,'about',entry[0])).toBe('Edited mission marker');
});

const cssNames = ['hero','desktopOrbit','mobileOrbit','orbitLine','orbitAccent','accentReverse','planet','planetDisk','content','eyebrow','description','actions','primary','secondary','activity','activityCard','cardFront','cardMiddle','cardBack','activityPaused','cardIcon','cardCheck','activityControl','featureStrip'];
mock.module('@/components/home-hero.module.css', () => ({default: Object.fromEntries(cssNames.map(k=>[k,k]))}));
for (const name of ['home','navbar','footer']) {
  test(`${name}: retains the pre-CMS shared layout`, async () => {
    const C = name === 'home' ? (await import('../components/cms-home-page')).CmsHomePage : name === 'navbar' ? (await import('../components/public-navbar')).default : (await import('../components/public-footer')).default;
    const seed = getWebsiteCmsSeed({slug:'home',route:'/',title:'Home'})!;
    const page: PublishedCmsPage = {...seed,route:'/',template:'home',version:1,publishedAt:null};
    const actual = skeleton(renderToStaticMarkup(<C page={page} />));
    const expected = skeleton((snapshots as Record<string,string>)[name]);
    expect(actual).toBe(expected);
  });
}
test('restored copy defaults fit CMS save and preview limits for every page', async () => {
  const pages = (await import('../lib/cms-seed')).WEBSITE_CMS_SEED_PAGES;
  for (const p of pages) {
    const seed = getWebsiteCmsSeed(p)!;
    expect(seed.content.sections.length).toBeLessThanOrEqual(40);
    for (const section of seed.content.sections.filter(s=>s.id.startsWith('original-layout-copy'))) expect(section.items?.length ?? 0).toBeLessThanOrEqual(60);
  }
});

test('original responsive CSS, artwork and theme interactions stay unchanged', async () => {
  const {readFileSync} = await import('node:fs');
  const {createHash} = await import('node:crypto');
  const hashes = (await import('./original-style-hashes.json')).default;
  const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
  for (const [file, hash] of Object.entries(hashes)) {
    if (file === 'globalsPrefix') continue;
    expect(digest(readFileSync(new URL('../'+file, import.meta.url)))).toBe(hash);
  }
  const prefix = hashes.globalsPrefix;
  const css = readFileSync(new URL('../app/globals.css', import.meta.url));
  expect(digest(css.subarray(0,prefix.length))).toBe(prefix.hash);
});
