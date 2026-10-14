import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Cookie Policy | OrbitaHR",
  description: "How OrbitaHR uses browser storage, cookies, and analytics on its public website.",
}

export default function CookiePolicyPage() {
  return <PublicInfoPage
    eyebrow="Privacy choices"
    title="Cookie Policy"
    description="This page explains the browser storage and analytics technologies used on the OrbitaHR website."
    updated="October 14, 2026"
    sections={[
      { title: "Browser preferences", body: "The website stores your selected visual theme in local browser storage so it can be remembered when you return. This preference is stored in your browser and is not a cookie." },
      { title: "Analytics", body: "The website uses Google Analytics to understand visits and improve the site. Google Analytics may use cookies or similar browser technologies to collect information about site usage. Google’s use of information is governed by Google’s own terms and privacy disclosures." },
      { title: "Managing browser storage", body: "You can clear or restrict cookies and local storage through your browser settings. Blocking storage may affect remembered preferences or some site behavior. For details on cookie rules and consent, consult the relevant guidance for your region.", link: { href: "https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/", label: "UK ICO cookies and similar technologies guidance", external: true } },
      { title: "Changes to this policy", body: "We may update this page when the technologies used on the website change. The date above shows when this page was last revised." },
      { title: "Contact", body: "Questions about privacy or browser data can be sent to privacy@orbitahr.app.", link: { href: "mailto:privacy@orbitahr.app", label: "Email our privacy contact" } },
    ]}
    action={{ href: "/privacy", label: "Read the Privacy Policy" }}
  />
}
