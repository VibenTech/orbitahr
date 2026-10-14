import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Security | OrbitaHR",
  description: "Learn about data isolation, access controls, encryption, and security practices across OrbitaHR.",
}

export default function SecurityPage() {
  return <PublicInfoPage
    eyebrow="Trust and security"
    title="Security built into the workflow."
    description="HR platforms handle sensitive employee information. OrbitaHR’s security approach focuses on protecting that information throughout everyday work."
    sections={[
      { title: "Tenant data isolation", body: "Each workspace is provisioned with its own tenant database, keeping one organization’s records separate from another’s." },
      { title: "Access controls and accountability", body: "Role based permissions help administrators control who can access sensitive workflows. Audit history supports review of important changes." },
      { title: "Encryption and infrastructure", body: "OrbitaHR’s published security materials describe encryption at rest and in transit, along with monitoring and regular security reviews." },
      { title: "Security documentation", body: "For current audit reports, security questionnaires, or details about controls relevant to your organization, contact our team." },
      { title: "Privacy", body: "Read how OrbitaHR handles personal information and privacy requests.", link: { href: "/privacy", label: "View the Privacy Policy" } },
    ]}
    action={{ href: "/contact", label: "Contact our team" }}
  />
}
