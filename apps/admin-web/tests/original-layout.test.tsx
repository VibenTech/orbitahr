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
    for (const section of seed.content.sections) expect(section.items?.length ?? 0).toBeLessThanOrEqual(60);
  }
});

// Visual reference: origin/main 0c55b34, including branding and pricing-toggle fixes.
// Unchanged page structure fixtures originated at afb1cd2; calculator/navbar use main.
test('approved teal/navy branding, responsive CSS and theme interactions stay unchanged', async () => {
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

function setContentPath(content: any, path: string, value: string) {
  const parts = path.split('.');
  let parent = content;
  for (const key of parts.slice(0,-1)) parent = key.startsWith('@') ? parent.find((item: any)=>item.id===key.slice(1)) : parent[key];
  parent[parts.at(-1)!] = value;
}
for (const template of slugs) {
  test(`${template}: registered copy is editable in CMS and cannot restyle the page`, async () => {
    const registry: Record<string, Record<string, {text:string;path?:string;kind?:string}>> = (await import('../lib/cms-original-copy.json')).default;
    const Component = (await import(`../components/original-pages/${template}.tsx`)).default;
    const page = pageFor(template);
    const plans = page.content.pricing?.plans.map(p=>({name:p.name,tag:p.tag,perMo:p.monthlyPrice,perAnnualMo:p.annualMonthlyPrice,maxSeats:p.maxSeats,features:p.features,cta:p.cta,href:p.href,featured:p.featured}));
    const render = (snapshot: PublishedCmsPage) => renderToStaticMarkup(<Component page={snapshot} plans={plans} />);
    const baseline = render(page);
    const missingControls: string[] = [], disconnected: string[] = [], changedLayout: string[] = [];
    let renderedOverrides = 0;
    for (const [key,field] of Object.entries(registry[template]!)) {
      const draft = structuredClone(page);
      const marker = field.kind === 'url' ? `/cms-binding-${key}` : `CMS_BINDING_${key}`;
      const current = originalText(page,template,key);
      if (field.path) setContentPath(draft.content,field.path,marker);
      else {
        const item = draft.content.sections.flatMap(s=>s.items??[]).find(i=>i.id===key);
        if (!item) { missingControls.push(key); continue; }
        item.body=marker;
      }
      if (originalText(draft,template,key)!==marker) disconnected.push(key);
      const changed = render(draft);
      // Inactive error/loading/carousel states still have editor controls and a resolver check above.
      if (changed.includes(marker)) renderedOverrides++;
      if (skeleton(changed)!==skeleton(baseline)) changedLayout.push(key);
    }
    expect(renderedOverrides).toBeGreaterThan(0);
    expect(missingControls).toEqual([]);
    expect(disconnected).toEqual([]);
    expect(changedLayout).toEqual([]);
  });
}
test('Home ignores CMS section order, added blocks and design variants', async () => {
  const {CmsHomePage} = await import('../components/cms-home-page');
  const seed = getWebsiteCmsSeed({slug:'home',route:'/',title:'Home'})!;
  const published: PublishedCmsPage = {...seed,route:'/',template:'home',version:1,publishedAt:null};
  const draft=structuredClone(published);
  draft.content.sections.reverse();
  draft.content.sections.push({id:'injected-layout',kind:'content',layout:'banner',eyebrow:'',title:'Unexpected section',body:'Unexpected content',imageUrl:'',imageAlt:'',ctaLabel:'',ctaHref:''});
  Object.assign(draft.content.hero,{layout:'split',alignment:'left',tone:'brand',size:'compact',imageUrl:'/unexpected.png'});
  const before=renderToStaticMarkup(<CmsHomePage page={published}/>);
  const after=renderToStaticMarkup(<CmsHomePage page={draft}/>);
  expect(after).toBe(before);
});
test('CMS destinations accept content URLs and reject executable or protocol-relative links', async () => {
  const {safeContentUrl}=await import('../lib/cms-original-content');
  for(const url of ['/contact','#platform','https://example.com','mailto:hello@example.com','tel:+1234'])expect(safeContentUrl(url)).toBe(true);
  for(const url of ['javascript:alert(1)','//example.com','/\\example.com','\njavascript:alert(1)','data:text/html,example'])expect(safeContentUrl(url)).toBe(false);
});

test('imported content requires a real CMS save and becomes clean only after persistence', async () => {
  const {pageDraftIsDirty,blankSeo}=await import('../lib/cms-draft-state');
  const seed=getWebsiteCmsSeed({slug:'about',route:'/about',title:'About'})!;
  const persisted={title:seed.title,draftContent:structuredClone(seed.content),draftSeo:{...blankSeo(seed.title),...seed.seo}};
  persisted.draftContent.sections=persisted.draftContent.sections.filter(s=>!s.id.startsWith('original-layout-copy'));
  const imported=withOriginalLayoutCopy(persisted.draftContent,'/about');
  expect(pageDraftIsDirty(persisted,persisted.title,imported,persisted.draftSeo)).toBe(true);
  const saved={...persisted,draftContent:structuredClone(imported)};
  expect(pageDraftIsDirty(saved,saved.title,imported,saved.draftSeo)).toBe(false);
});

test('changing an integration name or status copy cannot change its design variant', async () => {
  const {CmsHomePage}=await import('../components/cms-home-page');
  const seed=getWebsiteCmsSeed({slug:'home',route:'/',title:'Home'})!;
  const page:PublishedCmsPage={...seed,route:'/',template:'home',version:1,publishedAt:null};
  const before=renderToStaticMarkup(<CmsHomePage page={page}/>);
  const item=page.content.sections.find(s=>s.id==='integrations')!.items!.find(i=>i.id==='zkteco')!;
  item.title='A renamed integration'; item.eyebrow='An edited status';
  const after=renderToStaticMarkup(<CmsHomePage page={page}/>);
  expect(skeleton(after)).toBe(skeleton(before));
});

test('persistence audit distinguishes saved CMS content from code bootstrap defaults', async () => {
  const {missingOriginalContentFields}=await import('../lib/cms-original-content');
  const page=pageFor('integrations');
  expect(missingOriginalContentFields(page.content,page.route)).toEqual([]);
  const raw=structuredClone(page.content);
  raw.sections=raw.sections.filter(section=>!section.id.startsWith('original-layout-copy'));
  expect(missingOriginalContentFields(raw,page.route).length).toBeGreaterThan(0);
  expect(missingOriginalContentFields(withOriginalLayoutCopy(raw,page.route),page.route)).toEqual([]);
});

test('original page templates do not introduce literal visitor copy or destinations', async () => {
  const ts=await import('typescript');
  const {readFileSync}=await import('node:fs');
  const failures:string[]=[];
  const contentAttrs=new Set(['title','alt','placeholder','aria-label','href','src','eyebrow','description','updated']);
  const copyKeys=new Set(['title','body','label','name','headline','sub','desc','q','a','quote','author','description','href']);
  for(const template of slugs){
    const file=readFileSync(new URL(`../components/original-pages/${template}.tsx`,import.meta.url),'utf8');
    const source=ts.createSourceFile(template+'.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
    const visit=(node: import('typescript').Node)=>{
      if(ts.isJsxText(node)&&node.text.trim())failures.push(`${template}: literal JSX copy`);
      if(ts.isStringLiteral(node)&&node.text.trim()){
        if(ts.isJsxAttribute(node.parent)&&contentAttrs.has(node.parent.name.getText(source)))failures.push(`${template}: literal ${node.parent.name.getText(source)}`);
        if(ts.isPropertyAssignment(node.parent)&&node.parent.initializer===node&&copyKeys.has(node.parent.name.getText(source)))failures.push(`${template}: literal ${node.parent.name.getText(source)}`);
      }
      ts.forEachChild(node,visit);
    };
    visit(source);
  }
  expect(failures).toEqual([]);
});

test('public content readers never substitute bootstrap text for absent CMS values', async () => {
  const {originalFeature}=await import('../lib/cms-original-content');
  const {FEATURES_DATA}=await import('../lib/features-data');
  const page=pageFor('about');
  const key=Object.entries((await import('../lib/cms-original-copy.json')).default.about).find(([,field])=>!('path'in field))![0];
  page.content.sections=page.content.sections.filter(s=>!s.id.startsWith('original-layout-copy'));
  expect(originalText(page,'about',key)).toBe('');
  const product=pageFor('product-detail');
  product.content.sections=[];
  const result=originalFeature(product,FEATURES_DATA.attendance)!;
  expect(result.title).toBe('');
  expect(result.category).toBe('');
  expect(result.roi.value).toBe('');
  expect(result.roi.label).toBe('');
  expect(result.highlights.every(h=>h.name===''&&h.desc==='')).toBe(true);
  expect(result.stats).toEqual([]);
});


test('database JSON object key ordering does not create unsaved edits', async () => {
  const {pageDraftIsDirty,blankSeo}=await import('../lib/cms-draft-state');
  const page=pageFor('about');
  const reorder=(value:any):any=>Array.isArray(value)?value.map(reorder):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().reverse().map(key=>[key,reorder(value[key])])):value;
  const persisted={title:page.title,draftContent:reorder(page.content),draftSeo:reorder({...blankSeo(page.title),...page.seo})};
  expect(pageDraftIsDirty(persisted,page.title,withOriginalLayoutCopy(page.content,page.route),{...blankSeo(page.title),...page.seo})).toBe(false);
  const edited=structuredClone(page.content);edited.hero.heading='An actual edit';
  expect(pageDraftIsDirty(persisted,page.title,edited,{...blankSeo(page.title),...page.seo})).toBe(true);
});


test('fixed-template hero editing exposes consumed fields only', async () => {
  const {originalHeroFieldIsEditable: editable}=await import('../lib/cms-original-content');
  expect(editable('/about','heading')).toBe(false);
  expect(editable('/pricing','primaryCtaLabel')).toBe(false);
  expect(editable('/integrations','heading')).toBe(true);
  expect(editable('/products/attendance','description')).toBe(true);
  expect(editable('/','primaryCtaLabel')).toBe(true);
});
