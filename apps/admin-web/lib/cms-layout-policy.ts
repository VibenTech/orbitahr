import { FEATURES_DATA } from './features-data';

/** Existing website composition belongs to code, never to CMS content. */
export const ORIGINAL_PAGE_ROUTES = [
  '/', '/about', '/products', '/use-cases', '/pricing', '/integrations', '/blog',
  '/changelog', '/security', '/press', '/privacy', '/terms', '/cookies', '/gdpr', '/contact', '/demo',
] as const;
export const HOME_SECTION_ORDER = ['audiences', 'workflow', 'integrations', 'testimonials', 'faq', 'closing-cta'] as const;
export function hasFixedWebsiteLayout(route: string): boolean {
  return (ORIGINAL_PAGE_ROUTES as readonly string[]).includes(route)
    || (route.startsWith('/products/') && Boolean(FEATURES_DATA[route.slice('/products/'.length)]));
}
