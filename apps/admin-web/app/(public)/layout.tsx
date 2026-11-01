import { ThemeSwitcher } from "@/components/theme/theme-switcher"
import PublicNavbar from "@/components/public-navbar"
import PublicFooter from "@/components/public-footer"
import { getPublishedCmsSiteChrome, getPublishedCmsTheme } from "@/lib/cms-public"
import { CmsThemeStyles } from '@/components/cms-theme-styles'

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [siteChrome, theme] = await Promise.all([getPublishedCmsSiteChrome(), getPublishedCmsTheme()])
  return (
    <div className="public-site-shell">
      <CmsThemeStyles theme={theme ?? undefined} />
      <PublicNavbar siteNavigation={siteChrome?.navigation} />
      {children}
      <PublicFooter siteFooter={siteChrome?.footer} />
      <ThemeSwitcher />
    </div>
  )
}
