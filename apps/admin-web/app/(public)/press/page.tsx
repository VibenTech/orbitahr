import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Press | OrbitaHR",
  description: "Press and media information for OrbitaHR.",
}

export default function PressPage() {
  return <PublicInfoPage
    eyebrow="Press and media"
    title="OrbitaHR for your story."
    description="Find a concise introduction to OrbitaHR and reach our team for current company information, product details, or interview requests."
    sections={[
      { title: "About OrbitaHR", body: "OrbitaHR is a modern HR platform designed to bring people operations, payroll, attendance, hiring, and employee workflows into one place." },
      { title: "Media inquiries", body: "For press questions, interview requests, or approved brand assets, contact our team and include your publication and deadline.", link: { href: "mailto:hello@orbitahr.app", label: "Email hello@orbitahr.app" } },
      { title: "Company information", body: "For product details and company background, visit our About page.", link: { href: "/about", label: "About OrbitaHR" } },
    ]}
    action={{ href: "/contact", label: "Send a media inquiry" }}
  />
}
