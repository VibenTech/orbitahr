import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'WorkSyncPro — Modern HRMS for Growing Teams',
  description: 'HR management platform with attendance tracking, payroll, leave management, and more.',
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 border-b">
        <span className="text-xl font-bold text-blue-600">WorkSyncPro</span>
        <div className="flex gap-6 text-sm text-gray-600">
          <Link href="#features" className="hover:text-blue-600">Features</Link>
          <Link href="#pricing" className="hover:text-blue-600">Pricing</Link>
          <Link href="/demo" className="hover:text-blue-600">Request Demo</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-8 py-24 text-center max-w-4xl mx-auto">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">
          HR Management, <span className="text-blue-600">Simplified</span>
        </h1>
        <p className="text-xl text-gray-600 mb-10">
          WorkSyncPro brings attendance, payroll, leave management, and team communication into one modern platform — built for growing teams.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/demo" className="bg-blue-600 text-white px-8 py-3 rounded-lg font-semibold hover:bg-blue-700 transition">
            Request a Demo
          </Link>
          <Link href="#features" className="border border-gray-300 px-8 py-3 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition">
            Learn More
          </Link>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-gray-50 px-8 py-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">Everything your HR team needs</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { title: 'Attendance Tracking', desc: 'GPS check-in, late tracking, overtime calculation, and automated absence marking.' },
              { title: 'Payroll Management', desc: 'Automated payroll generation with allowances, deductions, and tax calculations.' },
              { title: 'Leave Management', desc: 'Multi-level approval workflows, leave balance tracking, and calendar integration.' },
              { title: 'Employee Profiles', desc: 'Centralized employee records with documents, performance history, and org charts.' },
              { title: 'Job Postings', desc: 'Post openings, manage applications, and schedule interviews — all in one place.' },
              { title: 'Team Communication', desc: 'Direct messages and group channels to keep your team connected.' },
            ].map((f) => (
              <div key={f.title} className="bg-white rounded-xl p-6 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-sm text-gray-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-8 py-20 text-center">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">Ready to get started?</h2>
        <p className="text-gray-600 mb-8">Schedule a personalized demo with our team today.</p>
        <Link href="/demo" className="bg-blue-600 text-white px-10 py-4 rounded-lg font-semibold text-lg hover:bg-blue-700 transition">
          Request a Demo
        </Link>
      </section>

      <footer className="border-t px-8 py-8 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} WorkSyncPro. All rights reserved.
      </footer>
    </main>
  );
}
