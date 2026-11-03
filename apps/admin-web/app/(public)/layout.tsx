import { ThemeSwitcher } from "@/components/theme/theme-switcher"
import PublicNavbar from "@/components/public-navbar"
import PublicFooter from "@/components/public-footer"
import { getPublishedCmsSiteChrome } from "@/lib/cms-public"

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const siteChrome = await getPublishedCmsSiteChrome()
  return (
    <div className="public-site-shell">
      <PublicNavbar siteNavigation={siteChrome?.navigation} />
      {children}
      <PublicFooter siteFooter={siteChrome?.footer} />
      <ThemeSwitcher />
    </div>
  )
}
