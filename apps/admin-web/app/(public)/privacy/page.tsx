import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default function PrivacyPolicyPage() {
  const sections = [
    {
      title: "1. Information We Collect",
      content: (
        <>
          <p className="text-gray-600">We collect information you provide directly to us, such as when you create an account, use our services, or contact us for support.</p>
          <h4 className="font-semibold text-gray-900 mt-4">Personal Information:</h4>
          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-600">
            <li>Name, email address, and contact information</li>
            <li>Company information and job title</li>
            <li>Profile information and preferences</li>
            <li>Payment and billing information</li>
          </ul>
          <h4 className="font-semibold text-gray-900 mt-4">Usage Information:</h4>
          <ul className="list-disc list-inside space-y-1 ml-4 text-gray-600">
            <li>Log data (IP address, browser type, pages visited)</li>
            <li>Device information and operating system</li>
            <li>Cookies and similar tracking technologies</li>
            <li>Attendance and work-related data</li>
          </ul>
        </>
      ),
    },
    {
      title: "2. How We Use Your Information",
      content: (
        <>
          <p className="text-gray-600">We use the information we collect to:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Provide, maintain, and improve our services</li>
            <li>Process transactions and send related information</li>
            <li>Send technical notices, updates, and support messages</li>
            <li>Respond to your comments and questions</li>
            <li>Monitor and analyze trends and usage</li>
            <li>Personalize and improve your experience</li>
            <li>Detect, investigate, and prevent security incidents</li>
            <li>Comply with legal obligations</li>
          </ul>
        </>
      ),
    },
    {
      title: "3. Information Sharing and Disclosure",
      content: (
        <>
          <p className="text-gray-600">We may share your information in the following circumstances:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li><strong>With your consent:</strong> When you explicitly agree to share information</li>
            <li><strong>Service providers:</strong> Third-party companies that help us operate our service</li>
            <li><strong>Legal requirements:</strong> When required by law or to protect our rights</li>
            <li><strong>Business transfers:</strong> In connection with mergers, acquisitions, or asset sales</li>
            <li><strong>Safety and security:</strong> To protect the safety of our users and the public</li>
          </ul>
          <p className="text-gray-600 mt-4">We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this policy.</p>
        </>
      ),
    },
    {
      title: "4. Data Security",
      content: (
        <>
          <p className="text-gray-600">We implement appropriate technical and organizational measures to protect your personal information. These measures include:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li>Encryption of data in transit and at rest</li>
            <li>Regular security assessments and updates</li>
            <li>Access controls and authentication</li>
            <li>Employee training on data protection</li>
            <li>Incident response procedures</li>
          </ul>
        </>
      ),
    },
    {
      title: "5. Data Retention",
      content: <p className="text-gray-600">We retain your personal information for as long as necessary to provide our services and fulfill the purposes outlined in this policy, unless a longer retention period is required by law. When we no longer need your information, we will securely delete or anonymize it.</p>,
    },
    {
      title: "6. Your Rights and Choices",
      content: (
        <>
          <p className="text-gray-600">You have the following rights regarding your personal information:</p>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li><strong>Access:</strong> Request access to your personal information</li>
            <li><strong>Correction:</strong> Request correction of inaccurate information</li>
            <li><strong>Deletion:</strong> Request deletion of your personal information</li>
            <li><strong>Portability:</strong> Request a copy of your data in a portable format</li>
            <li><strong>Objection:</strong> Object to certain uses of your information</li>
            <li><strong>Withdrawal:</strong> Withdraw consent where applicable</li>
          </ul>
          <p className="text-gray-600 mt-4">To exercise these rights, please contact us using the information in the &quot;Contact Us&quot; section.</p>
        </>
      ),
    },
    {
      title: "7. Cookies and Tracking Technologies",
      content: (
        <>
          <p className="text-gray-600">We use cookies and similar tracking technologies to enhance your experience and analyze usage patterns. You can control cookie settings through your browser preferences.</p>
          <h4 className="font-semibold text-gray-900 mt-4">Types of cookies we use:</h4>
          <ul className="list-disc list-inside space-y-1 ml-4 mt-2 text-gray-600">
            <li><strong>Essential cookies:</strong> Necessary for basic functionality</li>
            <li><strong>Analytics cookies:</strong> Help us understand how you use our service</li>
            <li><strong>Preference cookies:</strong> Remember your settings and preferences</li>
            <li><strong>Marketing cookies:</strong> Used for targeted advertising (with consent)</li>
          </ul>
        </>
      ),
    },
    {
      title: "8. International Data Transfers",
      content: <p className="text-gray-600">Your information may be transferred to and processed in countries other than your own. We ensure that such transfers comply with applicable data protection laws and implement appropriate safeguards.</p>,
    },
    {
      title: "9. Children&apos;s Privacy",
      content: <p className="text-gray-600">Our service is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. If we become aware that we have collected such information, we will take steps to delete it.</p>,
    },
    {
      title: "10. Changes to This Policy",
      content: <p className="text-gray-600">We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the &quot;Last updated&quot; date.</p>,
    },
    {
      title: "11. Contact Us",
      content: (
        <>
          <p className="text-gray-600">If you have any questions about this Privacy Policy, please contact us:</p>
          <div className="ml-4 mt-2 space-y-1 text-gray-600">
            <p><strong>Email:</strong> privacy@worksyncpro.com</p>
            <p><strong>Address:</strong> 123 Business St, Tech City, TC 12345</p>
            <p><strong>Phone:</strong> +1-555-0123</p>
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
            <h1 className="text-4xl font-bold mb-4 text-gray-900">Privacy Policy</h1>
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
              I Understand — Continue to Signup
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
