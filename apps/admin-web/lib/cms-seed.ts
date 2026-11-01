import type { CmsContent, CmsPage, CmsSeo } from './api';
import { FEATURES_DATA } from './features-data';
import { plans, pricingFeatureRows, pricingFaqs } from './pricing-data';
import { SITE_URL } from './site-config';

type SeedPage = Pick<CmsPage, 'slug' | 'route' | 'title'>;

const section = (id: string, eyebrow: string, title: string, body: string, extra: Partial<CmsContent['sections'][number]> = {}): CmsContent['sections'][number] => ({
  id, kind: 'content', layout: 'standard', eyebrow, title, body,
  imageUrl: '', imageAlt: '', ctaLabel: '', ctaHref: '', ...extra,
});

const itemBlock = (
  id: string,
  eyebrow: string,
  title: string,
  kind: 'feature-grid' | 'stats' | 'faq',
  items: NonNullable<CmsContent['sections'][number]['items']>,
  description = '',
) => section(id, eyebrow, title, description, { kind, items });

const formCopy = (id: string, title: string, entries: Record<string, string>) =>
  section(id, 'Form settings', title, 'Text labels, helper messages, loading states, and success copy used by this page form.', {
    kind: 'form-copy',
    items: Object.entries(entries).map(([key, value]) => ({ id: key, title: key, body: value })),
  });

const fixedSeeds: Record<string, { hero: CmsContent['hero']; sections: CmsContent['sections'] }> = {
  home: {
    hero: { eyebrow: 'One workspace for every part of HR', heading: 'Your people, time and payroll.\nAll moving together.', description: 'Keep employee records, attendance, leave and payroll connected, so your team can focus on the people behind the work.', layout: 'centered', alignment: 'center', tone: 'soft', size: 'large', primaryCtaLabel: 'Book a demo', primaryCtaHref: '/demo', secondaryCtaLabel: 'Explore the platform', secondaryCtaHref: '#platform' },
    sections: [
      itemBlock('audiences', 'A workspace for real work', 'Built for everyone.', 'feature-grid', [
        { id: 'hr', eyebrow: 'For HR teams', title: 'A clearer view of your people work.', body: 'Keep employee information, requests and day-to-day operations together.', href: '/products/employee-directory' },
        { id: 'managers', eyebrow: 'For managers', title: 'Keep team decisions moving.', body: 'Review attendance and leave requests in the flow of your work.', href: '/products/leave-management' },
        { id: 'employees', eyebrow: 'For employees', title: 'Everyday tasks, in reach.', body: 'Find your information and handle common requests through self-service.', href: '/products/attendance' },
      ], 'Give every person a useful view of the same connected workplace.'),
      section('workflow', 'One connected workspace', 'See how the work fits together.', 'From the first employee record to the next payroll run, give your team a clearer way to work. Choose a workflow and try it below.', { items: [
        { id: 'overview', eyebrow: 'Overview', title: 'Start with the whole picture', body: 'See your team’s dashboard and the work that needs attention.' },
        { id: 'people', eyebrow: 'People', title: 'Keep your people connected', body: 'Search employee records in the tenant workspace.' },
        { id: 'attendance', eyebrow: 'Attendance', title: 'Make every workday clearer', body: 'Review check-ins, status and attendance tools.' },
        { id: 'payroll', eyebrow: 'Payroll', title: 'Get ready for payroll', body: 'Explore payroll runs and preparation.' },
      ] }),
      itemBlock('integrations', 'Connected workflows', 'Work with the tools you already use.', 'feature-grid', [
        { id: 'google-calendar', eyebrow: 'Google', title: 'Google Calendar', body: 'Coordinate interviews and calendar events.', imageUrl: '/images/integrations/google-calendar.webp', imageAlt: 'Google Calendar logo', href: '/integrations' },
        { id: 'outlook-calendar', eyebrow: 'Outlook', title: 'Microsoft Outlook Calendar', body: 'Bring scheduling workflows into Outlook.', imageUrl: '/images/integrations/microsoft-outlook.svg', imageAlt: 'Microsoft Outlook logo', href: '/integrations' },
        { id: 'attendance-devices', eyebrow: 'Devices', title: 'Attendance devices', body: 'Sync supported device records with attendance workflows.', href: '/integrations' },
        { id: 'zkteco', eyebrow: 'Coming soon', title: 'ZKTeco', body: 'A dedicated ZKTeco attendance-device connection is coming soon.', imageUrl: '/images/integrations/zkteco.svg', imageAlt: 'ZKTeco logo', href: '/integrations' },
      ], 'Explore calendar connections, attendance devices, and what’s coming next.'),
      itemBlock('testimonials', 'From the workday', 'Words of Appreciation', 'feature-grid', [
        { id: 'sarah-mitchell', eyebrow: 'HR Director · Nexa Solutions', title: 'Sarah Mitchell', body: 'OrbitaHR brought our people information and daily requests into one clear place. Our team spends less time chasing updates and more time supporting employees.', imageUrl: '/images/testimonials/sarah.jpg', imageAlt: '' },
        { id: 'james-carter', eyebrow: 'People Operations Lead · Northstar Group', title: 'James Carter', body: 'Attendance and leave are easier for our managers to follow. Everyone knows where a request stands, and our people have a clearer way to handle everyday tasks.', imageUrl: '/images/testimonials/james.jpg', imageAlt: '' },
        { id: 'priya-raman', eyebrow: 'Operations Manager · Meridian Works', title: 'Priya Raman', body: 'Having employee records, schedules and payroll inputs together gives our team a much more consistent way to manage the work behind our people.', imageUrl: '/images/testimonials/priya.jpg', imageAlt: '' },
      ], 'Teams use OrbitaHR to make everyday people operations clearer, from attendance and leave to payroll and onboarding.'),
      itemBlock('faq', 'A few useful details', 'Questions before you choose?', 'faq', [
        { id: 'faq-include', title: 'What does OrbitaHR include?', body: 'OrbitaHR brings employee records, attendance, leave workflows, payroll preparation and talent tools into one workspace. Available features can depend on your plan and setup.' },
        { id: 'faq-onboarding', title: 'How does onboarding work?', body: 'The team can walk through your employee data, policies, schedules and approval flows, then agree on setup steps for your workspace.' },
        { id: 'faq-import', title: 'Can we import existing employee data?', body: 'Bring your current data format to a product walkthrough. The team can review it with you and explain the import options available for your workspace.' },
        { id: 'faq-self-service', title: 'How does employee self-service work?', body: 'Employees can use their workspace to review information, check attendance, request leave and access payslips where those features are enabled.' },
        { id: 'faq-integrations', title: 'What integrations are available?', body: 'OrbitaHR supports calendar connections and attendance device workflows. The available options depend on your workspace; see Integrations or ask the team about a specific system.' },
        { id: 'faq-pricing', title: 'How does pricing work?', body: 'The Pricing page lists current plans and billing options. For a specific team setup, the team can help clarify which plan fits.' },
      ]),
      section('closing-cta', 'See OrbitaHR in context', 'Make more room for your people.', 'Walk through your team’s attendance, leave and payroll workflows with our team.', { layout: 'banner', ctaLabel: 'Book a Demo', ctaHref: '/demo' }),
      formCopy('home-ui-copy', 'Homepage interface copy', {
        heroPrimaryCtaLabel: 'Book a demo', heroSecondaryCtaLabel: 'Explore the platform',
        orbitArtworkLabel: 'OrbitaHR product areas arranged along orbital paths', orbitExplorePrefix: 'Explore', orbitEmployeesLabel: 'Employees', orbitEmployeesHref: '/products/employee-directory', orbitRecruitmentLabel: 'Recruitment', orbitRecruitmentHref: '/products/job-postings', orbitAttendanceLabel: 'Attendance', orbitAttendanceHref: '/products/attendance', orbitPayrollLabel: 'Payroll', orbitPayrollHref: '/products/payroll', orbitLeaveLabel: 'Leave', orbitLeaveHref: '/products/leave-management', orbitPerformanceLabel: 'Performance', orbitPerformanceHref: '/products/performance-reviews', orbitDocumentsLabel: 'Documents', orbitDocumentsHref: '/products/document-vault', orbitSecurityLabel: 'Security', orbitSecurityHref: '/security',
        activityAriaLabel: 'Example OrbitaHR activity', activityOneTitle: 'Leave request approved', activityOneMeta: 'Time off · Sample activity', activityTwoTitle: 'Today’s attendance is in view', activityTwoMeta: 'Time & attendance · Sample activity', activityThreeTitle: 'Payroll inputs ready to review', activityThreeMeta: 'Compensation · Sample activity', pauseActivityLabel: 'Pause activity animation', playActivityLabel: 'Play activity animation',
        featureStripAriaLabel: 'OrbitaHR product areas', featureStripHeading: 'Connected across your workday', featurePeopleLabel: 'People', featureTimeLabel: 'Time & leave', featurePayrollLabel: 'Payroll', featureInsightsLabel: 'Insights',
        audienceExploreLabel: 'Explore', audienceExploreSuffix: 'explore OrbitaHR', audienceIllustrationNote: 'Interface illustrations are sample layouts, not live customer data.', peopleOverviewLabel: 'People overview', workspaceLabel: 'Workspace', peopleLabel: 'People', employeeRecordsLabel: 'Employee records', requestsLabel: 'Requests', leaveAttendanceLabel: 'Leave & attendance', leaveRequestLabel: 'LEAVE REQUEST', reviewTeamRequestLabel: 'Review a team request', readyForDecisionLabel: 'Ready for your decision', reviewRequestLabel: 'Review request', attendanceViewLabel: 'Attendance view', myWorkspaceLabel: 'My workspace', employeeSelfServiceLabel: 'Employee self-service', workInOnePlaceLabel: 'Your work, in one place', audienceAttendanceLabel: 'Attendance', requestLeaveLabel: 'Request leave', payslipsLabel: 'Payslips',
        workflowChooserLabel: 'Choose a tenant workflow', workflowEyebrow: 'EXPLORE A WORKDAY', workflowOpenLabel: 'Open the full-size preview', workflowPreviewLabel: 'interactive OrbitaHR product preview', workflowPreviewStatus: 'INTERACTIVE PRODUCT PREVIEW', workflowPreviewNote: 'Tenant UI · Sample data', workflowOpenNewTabLabel: 'Open product preview in a new tab', workflowIframeTitle: 'OrbitaHR interactive product preview', workflowUnavailableTitle: 'The product preview is being prepared.', workflowUnavailableBody: 'Book a walkthrough to see your team’s workflows in OrbitaHR.', workflowUnavailableHref: '/demo',
        integrationsCarouselLabel: 'Integrations and planned connections', showIntegrationPrefix: 'Show', comingSoonLabel: 'coming soon', previousIntegrationLabel: 'Previous integration', nextIntegrationLabel: 'Next integration', integrationsFootnote: 'Availability depends on your OrbitaHR workspace and configuration.',
        testimonialsCarouselLabel: 'Sample customer testimonials', testimonialRatingLabel: '5 out of 5 stars', testimonialRatingValue: '5.0', previousTestimonialLabel: 'Previous testimonial', nextTestimonialLabel: 'Next testimonial', testimonialDisclaimer: 'Illustrative testimonials · Demo content', pauseTestimonialsLabel: 'Pause testimonials', playTestimonialsLabel: 'Play testimonials', pauseLabel: 'Pause', playLabel: 'Play',
        faqContactPrefix: 'Still have questions?', faqContactHref: '/contact', faqContactLabel: 'Talk to our team', closingSecondaryHref: '/pricing', closingSecondaryLabel: 'View Pricing',
      }),
    ],
  },
  about: {
    hero: { heading: 'Built by HR people, for HR people.', description: 'OrbitaHR was born out of frustration. After a decade running HR operations at fast-growing companies, our founders were tired of stitching together eight different tools, exporting CSVs, and explaining why the system did not match reality.' },
    sections: [
      section('mission', 'Mission & vision', 'Humanizing the infrastructure of work', 'We believe the operational backbone of every company—payroll, attendance, compliance, hiring—shouldn’t be a source of stress. It should be invisible. Automated. Trusted.'),
      section('our-mission', 'Our mission', 'Free HR teams from repetitive administration', 'Our mission is to free HR teams from repetitive administration so they can build great cultures, develop people, and make the workplace a place worth being.'),
      section('vision', 'Our vision', 'People infrastructure for every company', 'Every company—from a ten-person startup to a 50,000-person enterprise—should have access to the quality of people infrastructure previously available only to the Fortune 500.'),
      itemBlock('values', 'Our values', 'The principles behind the product', 'feature-grid', [
        { id: 'people-first', title: 'People-first', body: 'Every design decision starts with the question: does this make life better for the employee?' },
        { id: 'craft', title: 'Relentless craft', body: 'We obsess over details. If something feels clunky, we improve it.' },
        { id: 'trust', title: 'Trust by default', body: 'We treat security as a product feature, with practical safeguards built into the platform.' },
        { id: 'scale', title: 'Built for scale', body: 'From 5 to 50,000 employees, OrbitaHR grows with you without re-implementation.' },
      ]),
      itemBlock('about-stats', 'Our impact', 'A growing people platform', 'stats', [
        { id: 'teams', title: 'HR teams worldwide', body: '10,000+' },
        { id: 'employees', title: 'Employees managed', body: '500K+' },
        { id: 'years', title: 'Years in operation', body: '6' },
        { id: 'satisfaction', title: 'Customer satisfaction', body: '98%' },
      ]),
      itemBlock('team', 'The team', 'Meet the people behind OrbitaHR', 'feature-grid', [
        { id: 'arjun-patel', title: 'Arjun Patel', eyebrow: 'Co-founder & CEO', body: 'Former VP People at Stripe. 15 years building HR systems at scale. Believes the best HR tech is the kind employees forget is there.' },
        { id: 'lauren-park', title: 'Lauren Park', eyebrow: 'Co-founder & CTO', body: 'Ex-Palantir engineer. Led infrastructure teams at 3 unicorns. Obsessed with distributed systems that never go down.' },
        { id: 'david-osei', title: 'David Osei', eyebrow: 'VP Product', body: 'Product lead at Workday and Rippling. Has shipped HR software used by 2M+ employees worldwide.' },
        { id: 'maria-santos', title: 'Maria Santos', eyebrow: 'VP Customer Success', body: 'Former Head of HR at a 10,000-person retail chain. Joined OrbitaHR to build the support experience she always wanted.' },
      ]),
      section('why-story', 'Why we built this', 'We understand the work behind HR.', 'We’ve sat in the HR manager’s chair. We’ve reconciled attendance sheets at midnight before payday. We’ve onboarded 50 people in a month with nothing but a Google Sheet and sheer determination.'),
      section('why', 'Our conviction', 'Built around the everyday work of supporting people.', 'That conviction drives every product decision at OrbitaHR. We are relentlessly focused on reducing the cognitive overhead of running a people function — so you can spend more time on what matters: your people.', { layout: 'banner', ctaLabel: 'Experience it yourself', ctaHref: '/demo' }),
    ],
  },
  products: { hero: { heading: 'Every HR workflow, one platform', description: 'Explore the tools OrbitaHR brings together for your team’s everyday people operations.' }, sections: [] },
  'use-cases': {
    hero: { heading: 'OrbitaHR works for your kind of team', description: 'Whether you’re a 10-person startup or a 10,000-person enterprise, OrbitaHR adapts to how you work.' },
    sections: [
      section('company-size', 'By company size', 'Scales with you from day one', 'The same platform powers a 12-person startup and a 5,000-employee enterprise. Pick your stage.'),
      ...[
        ['tech-saas', 'Tech & SaaS', 'Remote-friendly HR for engineering-led companies.', ['Remote-first attendance & async approvals', 'Engineering OKR & sprint alignment', 'Equity & option grant tracking', 'Webhook & API integrations']],
        ['ecommerce', 'E-commerce', 'Manage seasonal headcount and shift workers at scale.', ['Bulk seasonal staff onboarding', 'Warehouse shift scheduling', 'Performance-based commissions', 'High-volume hiring pipeline']],
        ['construction', 'Construction', 'GPS attendance for distributed field crews.', ['GPS geofenced clock-in per site', 'Safety training record management', 'Subcontractor payroll processing', 'Equipment asset tracking']],
        ['hospitality', 'Hospitality', 'Shift scheduling and tips management for hotels and restaurants.', ['Drag-and-drop shift rosters', 'Tips & service charge calculation', 'High-turnover onboarding automation', 'Multilingual staff portals']],
        ['education', 'Education', 'Faculty contracts, leaves, and performance reviews.', ['Academic-year leave calendars', 'Faculty appraisal cycles', 'Contract renewal workflows', 'Student-staff ratio reporting']],
        ['healthcare', 'Healthcare', 'Credential tracking and compliance for clinical staff.', ['License & credential expiry alerts', '24/7 shift coverage planning', 'HIPAA-aligned document handling', 'Compliance audit trail']],
        ['manufacturing', 'Manufacturing', 'Factory floor attendance and safety training records.', ['QR code clock-in at production lines', 'Shift & overtime management', 'Safety training completion tracking', 'Multi-shift payroll calculation']],
        ['financial-services', 'Financial Services', 'Audit-ready records and strict access control.', ['Role-based data access control', 'Immutable audit logs', 'Compliance-ready reporting', 'Background check integrations']],
        ['non-profit', 'Non-Profit / NGO', 'Donor-funded payroll management and volunteer tracking.', ['Grant-based cost centre allocation', 'Volunteer hour tracking', 'Multi-currency donor payroll', 'Impact reporting dashboards']],
        ['it-consulting', 'IT & Consulting', 'Utilization tracking and project-based timesheets.', ['Client-billable hour tracking', 'Project-based expense management', 'Consultant OKR alignment', 'Travel & per-diem management']],
        ['pharma', 'Pharmaceuticals', 'Structured data handling and training records for regulated teams.', ['Tenant data isolation', 'GxP training record management', 'Regulatory audit-ready reports', 'Lab contractor payroll']],
        ['staffing', 'Staffing & Recruiting', 'Manage high-volume hiring pipelines with the built-in ATS.', ['Multi-client ATS pipeline', 'Contractor vs permanent tracking', 'Commission & placement fee calc', 'Bulk offer letter generation']],
      ].map(([id, name, description, bulletValues]) => section(`industry-${id}`, 'Industry', name as string, description as string, { kind: 'bullet-list', items: (bulletValues as string[]).map((value, index) => ({ id: `${id}-${index + 1}`, title: value, body: '' })) })),
    ],
  },
  blog: { hero: { heading: 'Ideas for better people operations.', description: 'Practical perspectives on HR workflows, employee experience, and building teams that can do their best work.' }, sections: [section('topics', 'Topics', 'What we’ll cover', 'Simplifying recurring HR administration\nDesigning thoughtful onboarding experiences\nBuilding reliable payroll and attendance workflows\nUsing people data to make better decisions'), formCopy('blog-ui-copy', 'Blog article display copy', { backToArticlesLabel: 'All articles', defaultCategoryLabel: 'OrbitaHR Insights', authorPrefix: 'By', articleListEyebrow: 'Articles', articleListHeading: 'Latest articles' })] },
  changelog: { hero: { heading: 'What’s new at OrbitaHR.', description: 'A home for product improvements, new capabilities, and platform updates.' }, sections: [section('release-notes', 'Product updates', 'Release notes are coming soon', 'We’re preparing a public release notes feed. For current product capabilities, explore the product directory or talk with our team.')] },
  integrations: { hero: { heading: 'Bring your tools together.', description: 'Connect HR workflows with the systems your team already uses, and keep people data moving where it needs to go.' }, sections: [section('api', 'Connected workflows', 'REST API and webhooks', 'Build connections to accounting, ERP, CRM, and internal systems using the OrbitaHR API and event-driven webhooks.'), section('calendar', 'Scheduling', 'Calendars and interviews', 'Connect scheduling workflows with Google and Outlook calendars to coordinate interviews and team events.'), section('attendance-devices', 'Time & attendance', 'Attendance devices', 'Bring time records into your attendance workflows through supported biometric and device sync options.'), section('notifications', 'Communication', 'Email and notifications', 'Use workspace email settings and notification workflows to keep employees and admins informed.')] },
  press: { hero: { heading: 'OrbitaHR for your story.', description: 'Find a concise introduction to OrbitaHR and reach our team for current company information, product details, or interview requests.' }, sections: [section('company', 'Press and media', 'About OrbitaHR', 'OrbitaHR is a modern HR platform designed to bring people operations, payroll, attendance, hiring, and employee workflows into one place.'), section('media', 'Media inquiries', 'Talk with our team', 'For press questions, interview requests, or approved brand assets, contact our team and include your publication and deadline.', { ctaLabel: 'Contact OrbitaHR', ctaHref: '/contact' })] },
  security: { hero: { heading: 'Security built into the workflow.', description: 'HR platforms handle sensitive employee information. OrbitaHR’s security approach focuses on protecting that information throughout everyday work.' }, sections: [section('isolation', 'Security', 'Tenant data isolation', 'Each workspace is provisioned with its own tenant database, keeping one organization’s records separate from another’s.'), section('access', 'Security', 'Access controls and accountability', 'Role-based permissions help administrators control who can access sensitive workflows. Audit history supports review of important changes.'), section('encryption', 'Security', 'Encryption and infrastructure', 'OrbitaHR’s published security materials describe encryption at rest and in transit, along with monitoring and regular security reviews.')] },
  cookies: { hero: { heading: 'Cookie Policy', description: 'This page explains the browser storage and analytics technologies used on the OrbitaHR website.' }, sections: [section('preferences', 'Privacy choices', 'Browser preferences', 'The website stores your selected visual theme in local browser storage so it can be remembered when you return. This preference is stored in your browser and is not a cookie.'), section('analytics', 'Privacy choices', 'Analytics', 'The website uses Google Analytics to understand visits and improve the site. Google Analytics may use cookies or similar browser technologies to collect information about site usage.'), section('storage', 'Privacy choices', 'Managing browser storage', 'You can clear or restrict cookies and local storage through your browser settings. Blocking storage may affect remembered preferences or some site behavior.')] },
  gdpr: { hero: { heading: 'GDPR and data rights.', description: 'This page explains how to start a privacy request related to OrbitaHR and where organizations can find more information.' }, sections: [section('rights', 'Data protection', 'Making a data rights request', 'Depending on the circumstances, GDPR rights can include access, correction, erasure, restriction, objection, and data portability. If your information is part of an employer’s workspace, contact your employer or workspace administrator first.'), section('requests', 'Data protection', 'How requests are handled', 'We may need enough information to verify and route a request. We coordinate with the relevant organization when a request concerns data it controls. The applicable law and specific circumstances determine the response and timing.')] },
  contact: { hero: { heading: "Let's talk.", description: 'Questions about pricing, implementation, or security? Our team responds to every message within one business day.' }, sections: [section('contact-info', 'Contact information', 'Reach the OrbitaHR team', 'Email: hello@orbitahr.app\nPhone: +1 (415) 500-2048\n340 Pine Street, San Francisco, CA 94104'), formCopy('contact-form-copy', 'Contact form copy', {
    formHeading: 'Send us a message', addressLabel: 'Address', nameLabel: 'Full name', emailLabel: 'Work email', companyLabel: 'Company name', subjectLabel: 'Subject', messageLabel: 'How can we help?', submitLabel: 'Send message', submittingLabel: 'Sending…', successTitle: 'Message sent!', successBody: 'Thanks for reaching out. Our team will get back to you within one business day.', replyBadge: 'We reply within 24 hours', errorMessage: 'We could not send your message. Please try again.', requiredFieldMessage: 'Please complete this field.', invalidEmailMessage: 'Enter a valid email address.',
  })] },
  demo: { hero: { heading: 'See OrbitaHR in action live.', description: 'Meet with a product specialist to see how OrbitaHR can simplify your people operations.' }, sections: [section('demo-benefits', 'Your walkthrough', 'A demo built around your team', '30-minute live walkthrough of the platform\nTailored to your industry and team size\nQ&A with a product specialist\nPricing and implementation discussion'), section('demo-agenda', 'What we can cover', 'Bring your priorities', 'How your current HR workflows fit the platform\nWhich modules match your team’s priorities\nRollout options, integrations, and pricing'), formCopy('demo-form-copy', 'Demo form copy', {
    stepLabel: '1 of 1', formHeading: 'Tell us about yourself', formIntro: 'We’ll tailor the walkthrough to your team.', nameLabel: 'Full name', emailLabel: 'Work email', companyLabel: 'Company name', roleLabel: 'Your role', teamSizeLabel: 'Team size', interestsLabel: 'What are you most interested in?', interestsHint: '(select all that apply)', messageLabel: "Anything specific you'd like to cover?", submitLabel: 'Book My Demo', submittingLabel: 'Booking your demo…', privacyText: 'No spam, ever. We’ll only use this to reach you about your demo.', successTitle: "You're booked!", successBody: 'Check your inbox for a calendar invite. Our team will reach out within 2 hours to confirm the details and learn more about your needs.', backHomeLabel: 'Back to home', errorMessage: 'Something went wrong. Please try again.', requiredFieldMessage: 'Please complete this field.', invalidEmailMessage: 'Enter a valid email address.', trustLabel: 'Security and compliance', encryptionLabel: 'AES-256 Encrypted', complianceLabel: 'GDPR Compliant', roleSummaryPrefix: 'Role:', interestsSummaryPrefix: 'Interests:', teamSizeOptions: '1–10\n11–50\n51–200\n201–500\n500+', interestOptions: 'Employee Management\nPayroll & Benefits\nAttendance Tracking\nLeave Management\nProject Management\nRecruitment & Hiring',
  })] },
  careers: { hero: { heading: 'Shape the Future of Work', description: "We're building the infrastructure for the modern workforce. Come join us on our mission to empower organizations worldwide." }, sections: [
    section('career-openings', 'Join the OrbitaHR Team', 'Open positions', 'Search by role, department, or location.'),
    section('career-empty', 'Open positions', 'No open positions found', 'Check back later for new opportunities!'),
    section('career-cta', 'Careers', "Don't see a perfect fit?", "We're always looking for talented people to join our talent pool. Send us your resume and we'll keep you in mind for future roles.", { ctaLabel: 'Get in touch', ctaHref: '/contact' }),
    formCopy('career-ui-copy', 'Careers page copy', {
      searchPlaceholder: 'Search by role, department, or location...', loadingLabel: 'Loading open positions…', positionCountLabel: '{count} Open Positions', noSearchResults: 'No results for “{query}”.', errorRetryLabel: 'Try Again', jobsErrorMessage: 'We could not load open positions. Please try again.', remoteLabel: 'REMOTE', viewDetailsLabel: 'View Details', remoteLocationLabel: 'Remote', emptyBody: 'Check back later for new opportunities!', jobType_FULL_TIME: 'Full-time', jobType_PART_TIME: 'Part-time', jobType_CONTRACT: 'Contract', jobType_INTERN: 'Internship',
      jobLoadingLabel: 'Loading job details…', jobNotFoundTitle: 'Job Not Found', jobNotFoundBody: "The position you're looking for might have been filled or the link is broken.", backToJobsLabel: 'Back to All Jobs', aboutRoleHeading: 'About the Role', requirementsHeading: 'Requirements', benefitsHeading: 'Benefits', applyHeading: 'Apply for this role', fullNameLabel: 'Full Name', emailAddressLabel: 'Email Address', phoneNumberLabel: 'Phone Number', resumeLabel: 'Resume / CV (PDF)', coverLetterLabel: 'Cover Letter (Optional)', applicationReceivedTitle: 'Application Received!', applicationReceivedBody: 'Thank you for your interest in joining OrbitaHR. Our team will review your profile and get back to you soon.', otherOpeningsLabel: 'View Other Openings', submittingApplicationLabel: 'SUBMITTING...', submitApplicationLabel: 'SUBMIT APPLICATION', applicationErrorMessage: 'Something went wrong. Please try again.', requiredFieldMessage: 'Please complete this field.', invalidEmailMessage: 'Enter a valid email address.', postedOnLabel: 'Posted on',
    }),
  ] },
  privacy: { hero: { heading: 'Privacy Policy', description: 'Last updated: January 15, 2025' }, sections: [
    section('introduction', 'Privacy Policy', 'Introduction', "OrbitaHR, Inc. ('OrbitaHR', 'we', 'us', or 'our') operates the OrbitaHR HRMS platform (the 'Service'). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Service. Please read this policy carefully. If you disagree with its terms, please discontinue use of the Service. We reserve the right to make changes to this policy at any time. We will alert you about any changes by updating the 'Last updated' date."),
    section('data-collected', 'Privacy Policy', 'Data We Collect', 'We collect information you provide directly to us, such as when you create an account, import employee data, or contact support. This includes: personal identifiers (name, email, employee ID); employment data (department, role, salary, attendance records); device and usage data (IP address, browser type, pages visited); and communication data (support tickets, chat messages). We do not sell personal data to third parties under any circumstances.'),
    section('how-we-use', 'Privacy Policy', 'How We Use Data', 'We use the information we collect to: provide, maintain, and improve the Service; process payroll and HR transactions on your behalf; send transactional and service communications; enforce our terms and policies; comply with legal obligations; and generate aggregated, anonymized analytics that cannot identify individual users. We process tenant employee data solely as a data processor acting on your instructions as data controller.'),
    section('sharing', 'Privacy Policy', 'Data Sharing', 'We may share your information with: service providers who assist in our operations (AWS, Stripe, SendGrid) under strict data processing agreements; professional advisors (lawyers, accountants) under confidentiality obligations; law enforcement or government bodies when required by valid legal process; and successors in a merger or acquisition, with advance notice to you. We never share personally identifiable employee data for advertising or marketing purposes.'),
    section('retention', 'Privacy Policy', 'Data Retention', 'We retain account data for the duration of your subscription plus 90 days after cancellation, during which you may export your data. After this period, we permanently delete all workspace data from our systems within 30 days. Backup copies may persist for up to an additional 60 days in encrypted form. You may request earlier deletion by contacting privacy@orbitahr.app.'),
    section('security', 'Privacy Policy', 'Security', 'We implement AES-256 encryption at rest, TLS 1.3 in transit, role-based access controls, multi-factor authentication options, continuous intrusion monitoring, and annual third-party penetration tests. Our security status page is publicly available. In the event of a data breach affecting your workspace, we will notify you within 72 hours as required by GDPR and applicable laws.'),
    section('your-rights', 'Privacy Policy', 'Your Rights', "Depending on your jurisdiction, you may have the right to: access the personal data we hold about you; correct inaccurate data; request deletion ('right to be forgotten'); restrict or object to processing; data portability (receive your data in a machine-readable format); and withdraw consent at any time. To exercise these rights, contact privacy@orbitahr.app. We will respond within 30 days. EU residents may also lodge a complaint with their local supervisory authority."),
    section('cookies', 'Privacy Policy', 'Cookies', 'We use essential cookies to authenticate sessions and remember preferences. We use analytics cookies (with your consent) to understand how the Service is used. We do not use advertising cookies. You can control cookie preferences in your browser settings or through our cookie consent banner. Disabling essential cookies may affect Service functionality.'),
    section('contact', 'Privacy Policy', 'Contact Us', 'If you have questions about this Privacy Policy or our data practices, please contact our Data Protection Officer at: privacy@orbitahr.app. OrbitaHR, Inc., 340 Pine Street, San Francisco, CA 94104, United States. For EU/EEA inquiries, you may also contact our EU Representative at eu-privacy@orbitahr.app.'),
  ] },
  terms: { hero: { heading: 'Terms of Service', description: 'Last updated: January 15, 2025' }, sections: [
    section('acceptance', 'Terms of Service', 'Acceptance of Terms', 'By accessing or using the OrbitaHR platform, you agree to be bound by these Terms of Service and our Privacy Policy. If you do not agree to these terms, you may not use the Service. These terms apply to all users, including Workspace Administrators, HR Managers, and Employees. If you are accepting these terms on behalf of a company, you represent that you have the authority to bind that company to these terms.'),
    section('description', 'Terms of Service', 'Service Description', "OrbitaHR provides a cloud-based Human Resource Management System (HRMS) that enables organizations to manage employee records, attendance, payroll, leave, projects, and recruitment. The Service is provided 'as-is' and 'as-available'. We reserve the right to modify, suspend, or discontinue any part of the Service with reasonable notice. We will use commercially reasonable efforts to maintain 99.9% uptime, as defined in our SLA."),
    section('account', 'Terms of Service', 'Account Responsibilities', 'You are responsible for maintaining the security of your account credentials. You must immediately notify us of any unauthorized use of your account. You agree not to share login credentials across users — each user must have a unique account. Workspace Administrators are responsible for the actions of all users within their workspace. OrbitaHR is not liable for any loss or damage arising from unauthorized access to your account.'),
    section('acceptable-use', 'Terms of Service', 'Acceptable Use', 'You agree not to use the Service to: violate any applicable law or regulation; infringe upon intellectual property rights; transmit malware or engage in denial-of-service attacks; scrape or harvest data from the Service; reverse-engineer or decompile the Service; impersonate any person or entity; or harass, threaten, or harm other users. We reserve the right to suspend or terminate accounts that violate these terms without prior notice.'),
    section('payment', 'Terms of Service', 'Payment & Billing', 'Paid plans are billed monthly or annually as selected. All fees are exclusive of taxes unless stated otherwise. You authorize OrbitaHR to charge your payment method on file at the beginning of each billing cycle. If a payment fails, we will retry three times over five business days before suspending your account. Refunds are issued on a pro-rata basis for annual plans cancelled within 30 days of purchase. Monthly plans are non-refundable.'),
    section('ip', 'Terms of Service', 'Intellectual Property', 'OrbitaHR and its licensors retain all intellectual property rights in the Service, including software, design, and documentation. You are granted a limited, non-exclusive, non-transferable license to use the Service for your internal business purposes. Your data remains yours — we claim no ownership over content you upload or create within the Service. You grant OrbitaHR a limited license to process your data solely to provide the Service.'),
    section('data', 'Terms of Service', 'Data & Privacy', 'We process personal data in accordance with our Privacy Policy, which is incorporated into these Terms by reference. You agree that OrbitaHR may use aggregated, anonymized usage data to improve the Service. For customers subject to GDPR, we act as a data processor and you act as the data controller. A Data Processing Agreement (DPA) is available upon request and is automatically in effect for EU customers. You are responsible for obtaining necessary consents from employees whose data you process using the Service.'),
    section('limitation', 'Terms of Service', 'Limitation of Liability', 'To the fullest extent permitted by law, OrbitaHR shall not be liable for any indirect, incidental, special, consequential, or punitive damages. Our total liability to you for any claim arising from the use of the Service shall not exceed the total fees paid by you in the twelve months preceding the claim. These limitations apply regardless of the theory of liability (contract, tort, negligence, strict liability) and even if OrbitaHR has been advised of the possibility of such damages.'),
    section('termination', 'Terms of Service', 'Termination', "Either party may terminate the agreement with 30 days' written notice. We may terminate immediately for material breach, non-payment, or violation of the Acceptable Use Policy. Upon termination: your access is revoked; you may export your data within 90 days; after 90 days, all data is permanently deleted. Sections relating to intellectual property, payment of outstanding fees, limitation of liability, and governing law survive termination."),
    section('contact', 'Terms of Service', 'Contact', 'For questions about these Terms, please contact our legal team at legal@orbitahr.app. OrbitaHR, Inc., 340 Pine Street, San Francisco, CA 94104. These Terms are governed by the laws of the State of California, without regard to conflict of law principles. Any disputes shall be resolved in the courts of San Francisco County, California.'),
  ] },
};

/** Initial page inventory used by the master database seed and the admin import action. */
export const WEBSITE_CMS_SEED_PAGES = [
  { slug: 'home', route: '/', title: 'Home', template: 'home' },
  { slug: 'pricing', route: '/pricing', title: 'Pricing', template: 'pricing' },
  { slug: 'about', route: '/about', title: 'About', template: 'about' },
  { slug: 'products', route: '/products', title: 'Platform', template: 'platform' },
  { slug: 'use-cases', route: '/use-cases', title: 'Solutions', template: 'solutions' },
  { slug: 'integrations', route: '/integrations', title: 'Integrations', template: 'listing' },
  { slug: 'blog', route: '/blog', title: 'Blog', template: 'blog-index' },
  { slug: 'changelog', route: '/changelog', title: 'Product updates', template: 'listing' },
  { slug: 'careers', route: '/careers', title: 'Careers', template: 'careers' },
  { slug: 'security', route: '/security', title: 'Security', template: 'standard' },
  { slug: 'press', route: '/press', title: 'Press', template: 'standard' },
  { slug: 'contact', route: '/contact', title: 'Contact', template: 'contact' },
  { slug: 'demo', route: '/demo', title: 'Book a demo', template: 'demo' },
  { slug: 'privacy', route: '/privacy', title: 'Privacy Policy', template: 'legal' },
  { slug: 'terms', route: '/terms', title: 'Terms of Service', template: 'legal' },
  { slug: 'cookies', route: '/cookies', title: 'Cookie Policy', template: 'legal' },
  { slug: 'gdpr', route: '/gdpr', title: 'GDPR', template: 'legal' },
  ...Object.entries(FEATURES_DATA).map(([slug, feature]) => ({ slug, route: `/products/${slug}`, title: feature.title, template: 'product' })),
] as const;

export function getWebsiteCmsSeed(page: SeedPage): { title: string; content: CmsContent; seo: CmsSeo } | null {
  let title = page.title;
  let content: CmsContent = { hero: { heading: '', description: '' }, sections: [] };
  if (page.slug === 'pricing') {
    content = {
      hero: { heading: 'Pricing that scales with your team', description: 'Per-employee pricing. No setup fees, no surprise charges. Slide to see your team’s monthly cost.' },
      sections: [formCopy('pricing-ui-copy', 'Pricing interface copy', {
        plansRegionLabel: 'Pricing plans', comparisonRegionLabel: 'Plan comparison', billingPeriodLabel: 'Billing period',
        monthlyLabel: 'Monthly', annualLabel: 'Annual', annualDiscountLabel: '−20%', teamSizeLabel: 'Team size',
        employeeSingularLabel: 'employee', employeePluralLabel: 'employees', teamSizeRangeMarkers: '5\n50\n200\n500+',
        featuredPlanLabel: 'Most popular', pricePerEmployeeUnit: '/emp/mo', pricePerMonthUnit: '/mo',
        teamTotalPrefix: 'Your team:', billedYearlyLabel: 'billed yearly', beyondSeatLimitPrefix: 'Beyond', seatsLabel: 'seats',
        seePlanPrefix: 'see', enterprisePlanLabel: 'Enterprise', customPriceLabel: 'Custom',
        customTermsLabel: 'Volume pricing & custom terms', trustNoCardLabel: 'No credit card required',
        trustSetupLabel: 'Setup in 48 hours', trustCancelLabel: 'Cancel anytime', faqHeading: 'Questions',
      })],
      pricing: {
        plans: plans.map((plan) => ({ id: plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: plan.name, tag: plan.tag, monthlyPrice: plan.perMo, annualMonthlyPrice: plan.perAnnualMo, currency: plan.currency ?? 'USD', billingBasis: plan.billingBasis ?? 'PER_EMPLOYEE', maxSeats: plan.maxSeats, features: plan.features, cta: plan.cta, href: plan.href, featured: plan.featured })),
        comparisonGroups: pricingFeatureRows.map(({ category, features }) => ({ id: category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category, features: features.map((feature, index) => ({ id: `${category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index + 1}`, name: feature.name, values: { starter: feature.s, professional: feature.p, enterprise: feature.e } })) })),
        faqs: pricingFaqs.map((faq, index) => ({ id: `pricing-faq-${index + 1}`, question: faq.q, answer: faq.a })),
      },
    };
  } else if (page.slug === 'products') {
    const categoryIds: Record<string, string> = { 'Core HR': 'core-hr', 'Time & Leave': 'time-leave', Payroll: 'payroll', 'Talent & Performance': 'talent', Recruitment: 'recruitment', Productivity: 'productivity', 'Analytics & Admin': 'analytics' };
    const categories = [...new Set(Object.values(FEATURES_DATA).map((feature) => feature.category))];
    content = {
      hero: fixedSeeds.products.hero,
      sections: categories.map((category) => {
        const items = Object.entries(FEATURES_DATA).filter(([, feature]) => feature.category === category).map(([slug, feature]) => ({ id: slug, title: feature.title, body: feature.description, href: `/products/${slug}` }));
        return section(categoryIds[category] ?? category.toLowerCase().replace(/[^a-z0-9]+/g, '-'), category, category, 'Explore the tools and workflows in this platform area.', { kind: 'feature-grid', items });
      }),
    };
  } else if (FEATURES_DATA[page.slug]) {
    const feature = FEATURES_DATA[page.slug];
    title = feature.title;
    content.hero = { heading: feature.headline, description: feature.description };
    content.sections = [
      ...feature.highlights.map((highlight, index) => section(`highlight-${index + 1}`, feature.category, highlight.name, highlight.desc)),
      itemBlock('feature-stats', 'At a glance', 'Key numbers', 'stats', feature.stats.map((stat, index) => ({ id: `stat-${index + 1}`, title: stat.label, body: stat.value }))),
      ...(feature.faqs?.length ? [itemBlock('feature-faqs', 'FAQ', 'Frequently asked questions', 'faq', feature.faqs.map((faq, index) => ({ id: `faq-${index + 1}`, title: faq.q, body: faq.a })))] : []),
    ];
  } else {
    const seed = fixedSeeds[page.slug];
    if (!seed) return null;
    content.hero = seed.hero;
    content.sections = structuredClone(seed.sections);
  }
  const descriptions: Record<string, string> = {
    home: 'Manage employees, attendance, leave and payroll in one connected workspace.',
    pricing: 'Compare OrbitaHR plans and pricing for your team. Choose monthly or annual billing and find the right fit.',
    products: 'Explore the OrbitaHR platform and connected HR workflows.',
    'use-cases': 'Explore OrbitaHR solutions for teams, industries, and workforce types.',
  };
  const canonical = page.route === '/' ? `${SITE_URL}/` : `${SITE_URL}${page.route}`;
  const seo: CmsSeo = { title: page.slug === 'pricing' ? 'HR Software Pricing — Transparent, Per-Employee Plans' : page.slug === 'home' ? 'OrbitaHR | HR, Attendance & Payroll' : `${title} | OrbitaHR`, description: FEATURES_DATA[page.slug]?.description ?? descriptions[page.slug] ?? content.hero.description.slice(0, 320), canonicalUrl: canonical, noIndex: false, noFollow: false };
  return { title, content, seo };
}
