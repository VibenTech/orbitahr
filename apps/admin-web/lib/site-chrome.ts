export interface CmsNavItem {
  label: string;
  description: string;
  href: string;
  icon: string;
}

export interface CmsNavGroup {
  heading: string;
  items: CmsNavItem[];
}

export interface CmsNavMenu {
  id: string;
  label: string;
  groups: CmsNavGroup[];
}

export interface CmsNavigation {
  mainNavigationLabel: string;
  brandHomeLabel: string;
  brandLogoUrl?: string;
  brandLogoAlt?: string;
  mobileMenuLabel: string;
  mobileNavigationLabel: string;
  mobileMenuOpenLabel: string;
  mobileMenuCloseLabel: string;
  menus: CmsNavMenu[];
  pricingLabel: string;
  pricingHref: string;
  ctaLabel: string;
  ctaHref: string;
  platformExploreLabel: string;
  platformExploreHref: string;
}

export interface CmsFooterLink { label: string; href: string }
export interface CmsFooterGroup { heading: string; links: CmsFooterLink[] }
export interface CmsSocialLink { label: string; href: string; icon: string }
export interface CmsFooter {
  navigationLabel: string;
  socialNavigationLabel: string;
  legalNavigationLabel: string;
  socialExternalLinkSuffix: string;
  description: string;
  socialHeading: string;
  copyrightText: string;
  groups: CmsFooterGroup[];
  socialLinks: CmsSocialLink[];
  legalLinks: CmsFooterLink[];
}

export const DEFAULT_SITE_NAVIGATION: CmsNavigation = {
  mainNavigationLabel: 'Main navigation',
  brandHomeLabel: 'OrbitaHR home',
  brandLogoUrl: '',
  brandLogoAlt: 'OrbitaHR',
  mobileMenuLabel: 'Main menu',
  mobileNavigationLabel: 'Mobile navigation',
  mobileMenuOpenLabel: 'Open navigation',
  mobileMenuCloseLabel: 'Close navigation',
  menus: [
    { id: 'Product', label: 'Platform', groups: [
      { heading: 'Core HR', items: [
        { label: 'Employee management', description: 'Keep employee records and team details together.', href: '/products/employee-directory', icon: 'Users' },
        { label: 'Documents', description: 'Organize employee documents in one workspace.', href: '/products/document-vault', icon: 'FileText' },
      ] },
      { heading: 'Time & Leave', items: [
        { label: 'Attendance', description: 'Review work time, shifts and attendance records.', href: '/products/attendance', icon: 'Clock3' },
        { label: 'Leave management', description: 'Manage leave requests and approvals.', href: '/products/leave-management', icon: 'CalendarDays' },
      ] },
      { heading: 'Payroll', items: [
        { label: 'Payroll preparation', description: 'Review payroll inputs and employee changes.', href: '/products/payroll', icon: 'Building2' },
      ] },
      { heading: 'Talent', items: [
        { label: 'Recruitment', description: 'Track job openings and candidate progress.', href: '/products/job-postings', icon: 'BriefcaseBusiness' },
        { label: 'Performance', description: 'Support reviews and employee development.', href: '/products/performance-reviews', icon: 'BarChart3' },
      ] },
    ] },
    { id: 'Solutions', label: 'Solutions', groups: [
      { heading: 'Use Cases', items: [
        { label: 'Explore use cases', description: 'Explore how OrbitaHR supports teams, industries, and workforce types.', href: '/use-cases', icon: 'Users' },
      ] },
      { heading: 'Common workflows', items: [
        { label: 'Attendance and shifts', description: 'Review schedules, time and exceptions.', href: '/products/attendance', icon: 'Clock3' },
        { label: 'Leave approvals', description: 'Help managers review employee requests.', href: '/products/leave-management', icon: 'CalendarDays' },
        { label: 'Payroll preparation', description: 'Bring approved changes into payroll review.', href: '/products/payroll', icon: 'FileText' },
      ] },
    ] },
    { id: 'Resources', label: 'Resources', groups: [
      { heading: 'Explore', items: [
        { label: 'Integrations', description: 'Explore current connection options.', href: '/integrations', icon: 'Globe2' },
        { label: 'Product updates', description: 'See what’s new across the platform.', href: '/changelog', icon: 'BookOpen' },
        { label: 'Security', description: 'Read about data handling and safeguards.', href: '/security', icon: 'ShieldCheck' },
        { label: 'Company blog', description: 'Ideas and practical guidance from OrbitaHR.', href: '/blog', icon: 'LifeBuoy' },
      ] },
    ] },
  ],
  pricingLabel: 'Pricing', pricingHref: '/pricing', ctaLabel: 'Book a Demo', ctaHref: '/demo',
  platformExploreLabel: 'Explore the platform', platformExploreHref: '/products',
};

export const DEFAULT_SITE_FOOTER: CmsFooter = {
  navigationLabel: 'Footer',
  socialNavigationLabel: 'Follow OrbitaHR',
  legalNavigationLabel: 'Legal',
  socialExternalLinkSuffix: '(opens in a new tab)',
  description: 'OrbitaHR brings your people, attendance, leave and payroll together in one connected workspace.',
  socialHeading: 'Follow us',
  copyrightText: 'All rights reserved.',
  groups: [
    { heading: 'Product', links: [
      { href: '/products', label: 'Platform' }, { href: '/products/attendance', label: 'Attendance' },
      { href: '/products/leave-management', label: 'Leave' }, { href: '/products/payroll', label: 'Payroll' },
      { href: '/pricing', label: 'Pricing' },
    ] },
    { heading: 'Resources', links: [
      { href: '/integrations', label: 'Integrations' }, { href: '/changelog', label: 'Product updates' },
      { href: '/blog', label: 'Blog' }, { href: '/security', label: 'Security' },
    ] },
    { heading: 'Company', links: [
      { href: '/about', label: 'About OrbitaHR' }, { href: '/contact', label: 'Contact' }, { href: '/press', label: 'Press' },
    ] },
  ],
  socialLinks: [
    { label: 'X', href: 'https://twitter.com/OrbitaHR', icon: 'X' },
    { label: 'Instagram', href: 'https://www.instagram.com/OrbitaHR', icon: 'Instagram' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/orbitahr', icon: 'Linkedin' },
    { label: 'GitHub', href: 'https://github.com/OrbitaHR', icon: 'Github' },
  ],
  legalLinks: [
    { href: '/privacy', label: 'Privacy Policy' }, { href: '/terms', label: 'Terms of Service' },
    { href: '/cookies', label: 'Cookie Policy' }, { href: '/gdpr', label: 'GDPR' },
  ],
};

export function normalizeSiteChromeAccessibility(
  navigation: CmsNavigation,
  footer: CmsFooter,
): { navigation: CmsNavigation; footer: CmsFooter } {
  return {
    navigation: { ...DEFAULT_SITE_NAVIGATION, ...navigation },
    footer: { ...DEFAULT_SITE_FOOTER, ...footer },
  };
}
