import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "GDPR and Data Rights | OrbitaHR",
  description: "Information for individuals and organizations about data rights and privacy requests related to OrbitaHR.",
}

export default function GdprPage() {
  return <PublicInfoPage
    eyebrow="Data protection"
    title="GDPR and data rights."
    description="This page explains how to start a privacy request related to OrbitaHR and where organizations can find more information."
    updated="October 14, 2026"
    sections={[
      { title: "Your organization and your data", body: "When an organization uses OrbitaHR to manage workforce information, that organization generally determines why and how the information is used. OrbitaHR processes workspace data to provide the service, as described in our Privacy Policy." },
      { title: "Making a data rights request", body: "Depending on the circumstances, GDPR rights can include access, correction, erasure, restriction, objection, and data portability. If your information is part of an employer’s workspace, contact your employer or workspace administrator first. For information held by OrbitaHR about your direct relationship with us, email privacy@orbitahr.app." },
      { title: "How requests are handled", body: "We may need enough information to verify and route a request. We coordinate with the relevant organization when a request concerns data it controls. The applicable law and specific circumstances determine the response and timing." },
      { title: "Official text", body: "For the full regulation and the rights it describes, consult the official text of the General Data Protection Regulation.", link: { href: "https://eur-lex.europa.eu/eli/reg/2016/679/oj", label: "Read Regulation (EU) 2016/679 on EUR-Lex", external: true } },
      { title: "Related information", body: "Our Privacy Policy explains what personal information we collect, how we use it, and how to contact us.", link: { href: "/privacy", label: "View the Privacy Policy" } },
    ]}
    action={{ href: "mailto:privacy@orbitahr.app", label: "Contact privacy team" }}
  />
}
