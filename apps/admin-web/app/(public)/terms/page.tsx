import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function TermsOfServicePage() {
  const sections = [
    {
      title: "1. Acceptance of Terms",
      content: <p className="text-gray-600">By accessing and using WorkSyncPro (&quot;the Service&quot;), you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.</p>,
    },
    {
      title: "2. Description of Service",
      content: (
        <>
          <p className="text-gray-600">WorkSyncPro is a comprehensive Human Resource Management System (HRMS) that provides:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Employee management and directory</li>
            <li>Attendance tracking and time management</li>
            <li>Leave request and approval system</li>
            <li>Payroll management</li>
            <li>Project and task management</li>
            <li>Job listing and recruitment management</li>
            <li>Reporting and analytics</li>
          </ul>
        </>
      ),
    },
    {
      title: "3. User Accounts and Registration",
      content: (
        <>
          <p className="text-gray-600">To access certain features of the Service, you must register for an account. You agree to:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Provide accurate, current, and complete information during registration</li>
            <li>Maintain and update your account information to keep it accurate and current</li>
            <li>Maintain the security of your password and account</li>
            <li>Accept responsibility for all activities under your account</li>
            <li>Notify us immediately of any unauthorized use of your account</li>
          </ul>
        </>
      ),
    },
    {
      title: "4. Acceptable Use Policy",
      content: (
        <>
          <p className="text-gray-600">You agree not to use the Service to:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Violate any applicable laws or regulations</li>
            <li>Transmit or store any content that is unlawful, harmful, threatening, abusive, or defamatory</li>
            <li>Attempt to gain unauthorized access to any part of the Service</li>
            <li>Interfere with or disrupt the Service or servers connected to the Service</li>
            <li>Use the Service for any commercial purpose without our express written consent</li>
            <li>Reverse engineer, decompile, or disassemble any part of the Service</li>
          </ul>
        </>
      ),
    },
    {
      title: "5. Data and Privacy",
      content: <p className="text-gray-600">Your privacy is important to us. Our collection and use of personal information is governed by our <Link href="/privacy" className="text-emerald-600 hover:underline">Privacy Policy</Link>, which is incorporated into these Terms by reference. By using the Service, you consent to the collection and use of information as described in our Privacy Policy.</p>,
    },
    {
      title: "6. Intellectual Property Rights",
      content: <p className="text-gray-600">The Service and its original content, features, and functionality are and will remain the exclusive property of WorkSyncPro and its licensors. The Service is protected by copyright, trademark, and other laws. Our trademarks and trade dress may not be used without our prior written consent.</p>,
    },
    {
      title: "7. Payment Terms",
      content: (
        <>
          <p className="text-gray-600">If you choose to upgrade to a paid plan:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Fees are billed in advance on a monthly or annual basis</li>
            <li>All fees are non-refundable unless otherwise stated</li>
            <li>We may change our fees with 30 days&apos; notice</li>
            <li>You are responsible for all applicable taxes</li>
            <li>Failure to pay may result in service suspension</li>
          </ul>
        </>
      ),
    },
    {
      title: "8. Service Availability",
      content: <p className="text-gray-600">We strive to maintain high service availability, but we do not guarantee that the Service will be available at all times. We may experience hardware, software, or other problems or need to perform maintenance resulting in interruptions, delays, or errors.</p>,
    },
    {
      title: "9. Limitation of Liability",
      content: <p className="text-gray-600">In no event shall WorkSyncPro, nor its directors, employees, partners, agents, suppliers, or affiliates, be liable for any indirect, incidental, special, consequential, or punitive damages, including without limitation, loss of profits, data, use, goodwill, or other intangible losses, resulting from your use of the Service.</p>,
    },
    {
      title: "10. Termination",
      content: <p className="text-gray-600">We may terminate or suspend your account and bar access to the Service immediately, without prior notice or liability, under our sole discretion, for any reason whatsoever, including but not limited to a breach of the Terms.</p>,
    },
    {
      title: "11. Changes to Terms",
      content: <p className="text-gray-600">We reserve the right, at our sole discretion, to modify or replace these Terms at any time. If a revision is material, we will provide at least 30 days&apos; notice prior to any new terms taking effect.</p>,
    },
    {
      title: "12. Contact Information",
      content: (
        <>
          <p className="text-gray-600">If you have any questions about these Terms of Service, please contact us at:</p>
          <div className="ml-4 mt-2 space-y-1 text-gray-600">
            <p>Email: legal@worksyncpro.com</p>
            <p>Address: 123 Business St, Tech City, TC 12345</p>
          </div>
        </>
      ),
    },
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="container mx-auto px-4 lg:px-6">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="flex items-center space-x-2">
              <span className="font-bold text-xl text-emerald-600 font-serif">WorkSyncPro</span>
            </Link>
            <Link href="/" className="text-sm font-medium text-gray-600 px-4 py-2 rounded-lg hover:bg-gray-100 transition-colors">
              Back to Home
            </Link>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 lg:px-6 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <Link href="/signup" className="inline-flex items-center text-sm text-gray-500 hover:text-emerald-600 mb-4 transition-colors">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Signup
            </Link>
            <h1 className="text-4xl font-bold mb-4 text-gray-900">Terms of Service</h1>
            <p className="text-gray-500 text-lg">
              Last updated: {new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
            </p>
          </div>

          <div className="space-y-6">
            {sections.map(({ title, content }) => (
              <div key={title} className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
                </div>
                <div className="px-6 py-4 space-y-3">{content}</div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link href="/signup" className="inline-flex items-center justify-center px-8 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition-colors">
              I Agree — Continue to Signup
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
