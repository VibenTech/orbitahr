import type { Metadata } from "next"
import { PublicInfoPage } from "@/components/public-info-page"

export const metadata: Metadata = {
  title: "Blog | OrbitaHR",
  description: "Ideas and practical guidance for modern people teams from OrbitaHR.",
}

export default function BlogPage() {
  return <PublicInfoPage
    eyebrow="OrbitaHR journal"
    title="Ideas for better people operations."
    description="Practical perspectives on HR workflows, employee experience, and building teams that can do their best work."
    sections={[
      { title: "Articles are on the way", body: "We’re putting together our first collection of guides and perspectives for HR and people operations teams. In the meantime, explore the platform or get in touch with our team." },
      { title: "Topics we’ll cover", items: ["Simplifying recurring HR administration", "Designing thoughtful onboarding experiences", "Building reliable payroll and attendance workflows", "Using people data to make better decisions"] },
    ]}
    action={{ href: "/products", label: "Explore the platform" }}
  />
}
