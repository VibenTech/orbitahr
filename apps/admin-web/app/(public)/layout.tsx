import { ThemeSwitcher } from "@/components/theme/theme-switcher"
import PublicNavbar from "@/components/public-navbar"
import PublicFooter from "@/components/public-footer"

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="public-site-shell">
      <PublicNavbar />
      {children}
      <PublicFooter />
      <ThemeSwitcher />
    </div>
  )
}
