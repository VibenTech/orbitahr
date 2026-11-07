/**
 * Default email templates seeded into the master DB (`EmailTemplate`).
 *
 * Every template shares one branded layout. Its logo is the {{brandLogoUrl}} placeholder, filled at send
 * time with the logo chosen in Email Templates → Brand logo. Each one is described by a small
 * spec (title, paragraphs, detail rows, button, …) so the HTML and plain-text versions stay in step,
 * and the HTML is passed through the same sanitizer the template editor uses, so a seeded template
 * re-saves unchanged.
 *
 * The catalog mirrors every email the platform sends today:
 *  - platform-api (`services/mailer.ts`, public demo/contact routes)
 *  - tenant-api notifications (`services/tenant-api/src/email-templates/*`)
 *  - the Marketing Hub starter campaigns
 */
import { EMAIL_LOGO_VARIABLE, EMAIL_THEME, type EmailTheme } from '../shared-types/src/emailTheme';
import { referencedVariables, sanitizeEmailHtml } from '../../services/platform-api/src/services/emailTemplateHtml';
import { renderBrandedEmail, renderBrandedEmailText, SITE_URL, SUPPORT_EMAIL, type EmailSpec } from '../../services/platform-api/src/services/emailLayout';

export type EmailTemplateCategory =
  | 'ACCOUNT' | 'SALES' | 'LEAVE' | 'PAYROLL' | 'EXPENSES' | 'ASSETS' | 'PROJECTS' | 'TASKS'
  | 'HIRING' | 'ONBOARDING' | 'COMPLIANCE' | 'MARKETING' | 'GENERAL';

export interface SeedVariable { key: string; label: string; required: boolean }

interface TemplateSpec extends EmailSpec {
  key: string;
  name: string;
  category: EmailTemplateCategory;
  description: string;
  subject: string;
  previewText: string;
  variables: SeedVariable[];
}

export interface EmailTemplateSeed {
  key: string;
  name: string;
  category: EmailTemplateCategory;
  description: string;
  subject: string;
  previewText: string;
  htmlBody: string;
  textBody: string;
  variables: SeedVariable[];
}

const v = (key: string, label: string, required = true): SeedVariable => ({ key, label, required });

// ── Catalog ─────────────────────────────────────────────────────────────────
function templateSpecs(siteUrl: string, TEAL: string): TemplateSpec[] {
  return [
    // ── Platform: tenants & sales ──
    {
      key: 'tenant-credentials', name: 'Tenant workspace credentials', category: 'ACCOUNT',
      description: 'Sent to a new tenant administrator when a workspace is provisioned, or when an admin re-sends credentials.',
      subject: 'Welcome to OrbitaHR — Access credentials for {{tenantName}}',
      previewText: 'Your {{tenantName}} workspace is ready. Here is how to sign in.',
      variables: [v('tenantName', 'Workspace name'), v('slug', 'Workspace slug'), v('loginUrl', 'Sign-in URL'), v('adminEmail', 'Admin email'), v('tempPassword', 'Temporary password'), v('plan', 'Plan')],
      pill: { label: 'Workspace ready', tone: 'brand' },
      title: 'Welcome to {{tenantName}}',
      paragraphs: ['Your OrbitaHR workspace is ready. Use the sign-in details below to access <strong>{{tenantName}}</strong>.'],
      details: [
        { label: 'Workspace', value: '{{tenantName}} ({{slug}})' },
        { label: 'Workspace URL', value: '{{loginUrl}}' },
        { label: 'Admin email', value: '{{adminEmail}}' },
        { label: 'Temporary password', value: '{{tempPassword}}', mono: true },
        { label: 'Plan', value: '{{plan}}' },
      ],
      cta: { label: 'Sign in to {{tenantName}}', href: '{{loginUrl}}', fallbackLink: true },
      callout: { tone: 'warning', html: '<strong>Keep your account secure.</strong> This is a temporary password. Sign in and change it as soon as possible. If you did not expect this email, contact your OrbitaHR administrator.' },
    },
    {
      key: 'demo-confirmation', name: 'Demo request confirmation', category: 'SALES',
      description: 'Sent to a prospect after they request a walkthrough on the website.',
      subject: 'Your OrbitaHR walkthrough request — we’ll be in touch soon',
      previewText: 'Thanks for your interest in OrbitaHR. Our team will contact you within one business day.',
      variables: [v('contactName', 'Contact name'), v('companyName', 'Company name'), v('referenceId', 'Reference ID'), v('email', 'Contact email'), v('companySize', 'Company size', false)],
      pill: { label: 'Demo request', tone: 'brand' },
      title: 'Thanks, {{contactName}} — we’ve got your request',
      paragraphs: ['Thank you for your interest in OrbitaHR! We have received your walkthrough request for <strong>{{companyName}}</strong>.'],
      callout: { tone: 'brand', html: '<strong>What happens next:</strong> our team will contact you within one business day to schedule a personalised walkthrough.' },
      details: [
        { label: 'Reference', value: '{{referenceId}}', mono: true },
        { label: 'Company', value: '{{companyName}}' },
        { label: 'Contact email', value: '{{email}}' },
        { label: 'Team size', value: '{{companySize}}' },
      ],
      note: `Urgent question? Reply to this email or write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${TEAL}">${SUPPORT_EMAIL}</a>.`,
    },
    {
      key: 'demo-admin-alert', name: 'New demo request alert (internal)', category: 'SALES',
      description: 'Internal alert sent to the platform notification address when a prospect requests a demo.',
      subject: '[New demo request] {{companyName}} ({{contactName}})',
      previewText: '{{contactName}} from {{companyName}} requested a walkthrough.',
      variables: [v('companyName', 'Company name'), v('contactName', 'Contact name'), v('email', 'Contact email'), v('phone', 'Phone', false), v('companySize', 'Company size', false), v('message', 'Message', false), v('adminUrl', 'Admin link to demo requests')],
      pill: { label: 'Internal', tone: 'neutral' },
      title: 'New demo request received',
      paragraphs: ['A prospect submitted a demo request on the marketing site.'],
      details: [
        { label: 'Company', value: '{{companyName}}' },
        { label: 'Contact', value: '{{contactName}}' },
        { label: 'Email', value: '{{email}}' },
        { label: 'Phone', value: '{{phone}}' },
        { label: 'Team size', value: '{{companySize}}' },
        { label: 'Message', value: '{{message}}' },
      ],
      cta: { label: 'Open demo requests', href: '{{adminUrl}}' },
    },
    {
      key: 'contact-acknowledgement', name: 'Contact form acknowledgement', category: 'SALES',
      description: 'Sent to someone who submits the website contact form.',
      subject: 'We received your message',
      previewText: 'Thanks for contacting OrbitaHR. We will reply within one business day.',
      variables: [v('firstName', 'First name')],
      title: 'Thanks, {{firstName}}!',
      paragraphs: ['We’ve received your message and will get back to you within one business day.', '— The OrbitaHR team'],
    },
    {
      key: 'contact-admin-alert', name: 'Contact form alert (internal)', category: 'SALES',
      description: 'Internal alert sent to the platform notification address when the website contact form is submitted.',
      subject: 'Contact form: {{subject}}',
      previewText: 'New message from {{contactName}}.',
      variables: [v('contactName', 'Name'), v('email', 'Email'), v('company', 'Company', false), v('subject', 'Subject'), v('message', 'Message')],
      pill: { label: 'Internal', tone: 'neutral' },
      title: 'New contact form submission',
      paragraphs: [],
      details: [
        { label: 'Name', value: '{{contactName}}' },
        { label: 'Email', value: '{{email}}' },
        { label: 'Company', value: '{{company}}' },
        { label: 'Subject', value: '{{subject}}' },
        { label: 'Message', value: '{{message}}' },
      ],
    },

    // ── Tenant: account & security ──
    {
      key: 'password-reset', name: 'Password reset', category: 'ACCOUNT',
      description: 'Sent when a user asks to reset their password. The link is valid for one hour.',
      subject: 'Reset your OrbitaHR password',
      previewText: 'Use this link within 1 hour to choose a new password.',
      variables: [v('firstName', 'First name'), v('resetUrl', 'Reset link')],
      pill: { label: 'Security', tone: 'neutral' },
      title: 'Reset your password',
      paragraphs: ['Hi {{firstName}},', 'You requested a password reset for your OrbitaHR account. Use the button below to choose a new password. This link is valid for <strong>1 hour</strong>.'],
      cta: { label: 'Reset password', href: '{{resetUrl}}', fallbackLink: true },
      note: 'If you didn’t request this, you can safely ignore this email. Your password will not change.',
    },
    {
      key: 'user-invite', name: 'User invitation', category: 'ACCOUNT',
      description: 'Invites someone to set up their OrbitaHR account.',
      subject: 'You have been invited to OrbitaHR',
      previewText: 'Accept your invitation to join your team on OrbitaHR.',
      variables: [v('firstName', 'First name'), v('inviteUrl', 'Invitation link'), v('expiryDays', 'Days until the invitation expires')],
      pill: { label: 'Invitation', tone: 'brand' },
      title: 'You’re invited to OrbitaHR',
      paragraphs: ['Hi {{firstName}},', 'You’ve been invited to join your team on OrbitaHR. Set up your account with the button below. This invitation expires in <strong>{{expiryDays}} days</strong>.'],
      cta: { label: 'Accept invitation', href: '{{inviteUrl}}', fallbackLink: true },
      note: 'If you weren’t expecting this, you can ignore this email.',
    },
    {
      key: 'employee-welcome', name: 'Employee welcome & credentials', category: 'ACCOUNT',
      description: 'Sent when HR creates an employee login with an initial password.',
      subject: 'Welcome to {{companyName}}',
      previewText: 'Your {{companyName}} account is ready. Here are your sign-in details.',
      variables: [v('firstName', 'First name'), v('companyName', 'Company name'), v('email', 'Login email'), v('password', 'Initial password'), v('loginUrl', 'Sign-in URL')],
      pill: { label: 'Welcome', tone: 'success' },
      title: 'Welcome to {{companyName}}',
      paragraphs: ['Hi {{firstName}},', 'Your account at <strong>{{companyName}}</strong> has been created. Sign in with the details below:'],
      details: [{ label: 'Email', value: '{{email}}' }, { label: 'Password', value: '{{password}}', mono: true }],
      cta: { label: 'Sign in to your account', href: '{{loginUrl}}', fallbackLink: true },
      callout: { tone: 'warning', html: 'For your security, change this password after you first sign in.' },
      note: 'Questions? Contact your HR department.',
    },

    // ── Tenant: leave, payroll, expenses ──
    {
      key: 'leave-approved', name: 'Leave request approved', category: 'LEAVE',
      description: 'Sent to an employee when their leave request is approved.',
      subject: 'Your leave request has been approved',
      previewText: 'Your {{leaveType}} from {{startDate}} to {{endDate}} is approved.',
      variables: [v('firstName', 'First name'), v('leaveType', 'Leave type'), v('startDate', 'Start date'), v('endDate', 'End date')],
      pill: { label: 'Leave approved', tone: 'success' },
      title: 'Your leave request was approved',
      paragraphs: ['Hi {{firstName}},', 'Good news — your time away has been <strong>approved</strong>.'],
      details: [{ label: 'Type', value: '{{leaveType}}' }, { label: 'From', value: '{{startDate}}' }, { label: 'To', value: '{{endDate}}' }],
      note: 'You can review your leave balances any time in OrbitaHR.',
    },
    {
      key: 'leave-rejected', name: 'Leave request declined', category: 'LEAVE',
      description: 'Sent to an employee when their leave request is rejected.',
      subject: 'Your leave request has been rejected',
      previewText: 'Your {{leaveType}} request could not be approved.',
      variables: [v('firstName', 'First name'), v('leaveType', 'Leave type'), v('startDate', 'Start date'), v('endDate', 'End date'), v('reason', 'Reason', false)],
      pill: { label: 'Leave update', tone: 'danger' },
      title: 'Your leave request was not approved',
      paragraphs: ['Hi {{firstName}},', 'Your leave request could not be approved at this time. Details are below.'],
      details: [{ label: 'Type', value: '{{leaveType}}' }, { label: 'From', value: '{{startDate}}' }, { label: 'To', value: '{{endDate}}' }, { label: 'Reason', value: '{{reason}}' }],
      note: 'If you have questions, reach out to your manager or HR.',
    },
    {
      key: 'payslip-ready', name: 'Payslip ready', category: 'PAYROLL',
      description: 'Sent to an employee when their payslip for a pay period is available.',
      subject: 'Your payslip for {{period}} is ready',
      previewText: 'Your {{period}} payslip has been processed.',
      variables: [v('firstName', 'First name'), v('period', 'Pay period (e.g. November 2026)'), v('netSalary', 'Net pay'), v('payslipUrl', 'Payslip link')],
      pill: { label: 'Payroll', tone: 'brand' },
      title: 'Your payslip is ready',
      paragraphs: ['Hi {{firstName}},', 'Your payslip for <strong>{{period}}</strong> has been processed.'],
      details: [{ label: 'Net pay', value: '{{netSalary}}' }],
      cta: { label: 'Download payslip', href: '{{payslipUrl}}' },
      note: 'If the button doesn’t work, contact HR for a copy.',
    },
    {
      key: 'expense-decision', name: 'Expense claim decision', category: 'EXPENSES',
      description: 'Sent to an employee when their expense claim is approved or rejected.',
      subject: 'Your expense claim was {{decision}}',
      previewText: 'There is an update on your expense claim.',
      variables: [v('firstName', 'First name'), v('decision', 'Decision (approved / rejected)')],
      pill: { label: 'Expenses', tone: 'brand' },
      title: 'Your expense claim was {{decision}}',
      paragraphs: ['Hi {{firstName}},', 'Your expense claim has been <strong>{{decision}}</strong>. Sign in to OrbitaHR to review the claim and any next steps.'],
      details: [{ label: 'Status', value: '{{decision}}' }],
    },

    // ── Tenant: assets, projects, tasks ──
    {
      key: 'asset-assigned', name: 'Asset assigned', category: 'ASSETS',
      description: 'Sent to an employee when a company asset is assigned to them.',
      subject: 'Asset assigned: {{assetTag}}',
      previewText: '{{assetName}} has been assigned to you.',
      variables: [v('firstName', 'First name'), v('assetName', 'Asset name'), v('assetTag', 'Asset tag'), v('portalUrl', 'Asset list link')],
      pill: { label: 'Asset assignment', tone: 'brand' },
      title: 'You have a new assigned asset',
      paragraphs: ['Hi {{firstName}},', 'The following company asset has been assigned to you. Please confirm receipt with your manager when you take possession.'],
      details: [{ label: 'Asset', value: '{{assetName}}' }, { label: 'Tag', value: '{{assetTag}}', mono: true }],
      cta: { label: 'Open asset list', href: '{{portalUrl}}' },
      note: 'If this assignment looks wrong, contact HR or your manager.',
    },
    {
      key: 'asset-returned', name: 'Asset returned', category: 'ASSETS',
      description: 'Sent to an employee when an asset is returned or reassigned.',
      subject: 'Asset returned: {{assetTag}}',
      previewText: '{{assetName}} has been returned or reassigned.',
      variables: [v('firstName', 'First name'), v('assetName', 'Asset name'), v('assetTag', 'Asset tag')],
      pill: { label: 'Asset update', tone: 'neutral' },
      title: 'Asset assignment updated',
      paragraphs: ['Hi {{firstName}},', 'This asset has been returned or reassigned in your workspace.'],
      details: [{ label: 'Asset', value: '{{assetName}}' }, { label: 'Tag', value: '{{assetTag}}', mono: true }],
    },
    {
      key: 'project-added', name: 'Added to a project', category: 'PROJECTS',
      description: 'Sent to an employee when they are added to a project.',
      subject: 'You have been added to the project: {{projectName}}',
      previewText: 'You are now a member of {{projectName}}.',
      variables: [v('firstName', 'First name'), v('projectName', 'Project name'), v('role', 'Project role', false)],
      pill: { label: 'Project', tone: 'brand' },
      title: 'You were added to a project',
      paragraphs: ['Hi {{firstName}},', 'You have been added to a project in OrbitaHR.'],
      details: [{ label: 'Project', value: '{{projectName}}' }, { label: 'Your role', value: '{{role}}' }],
      note: 'Open OrbitaHR to view tasks and collaborate with your team.',
    },
    {
      key: 'task-assigned', name: 'Task assigned', category: 'TASKS',
      description: 'Sent to each assignee when a task is assigned to them.',
      subject: 'You have been assigned a task: {{taskTitle}}',
      previewText: 'New task in {{projectName}}.',
      variables: [v('firstName', 'First name'), v('taskTitle', 'Task title'), v('projectName', 'Project name'), v('dueDate', 'Due date', false)],
      pill: { label: 'Task assignment', tone: 'brand' },
      title: 'You were assigned a task',
      paragraphs: ['Hi {{firstName}},', 'You have a new task waiting in OrbitaHR.'],
      details: [{ label: 'Task', value: '{{taskTitle}}' }, { label: 'Project', value: '{{projectName}}' }, { label: 'Due', value: '{{dueDate}}' }],
      note: 'Open OrbitaHR to view details, comments and attachments.',
    },

    // ── Tenant: hiring & onboarding ──
    {
      key: 'interview-scheduled', name: 'Interview scheduled', category: 'HIRING',
      description: 'Sent to a candidate when an interview is scheduled.',
      subject: 'Interview scheduled: {{jobTitle}}',
      previewText: 'Your interview for {{jobTitle}} is on {{scheduledDate}} at {{scheduledTime}}.',
      variables: [v('candidateName', 'Candidate name'), v('jobTitle', 'Job title'), v('interviewType', 'Format (video, phone, on-site)'), v('scheduledDate', 'Date'), v('scheduledTime', 'Time'), v('location', 'Location', false), v('meetingLink', 'Meeting link', false)],
      pill: { label: 'Interview', tone: 'neutral' },
      title: 'Your interview is scheduled',
      paragraphs: ['Dear {{candidateName}},', 'Thank you for your interest. We’d like to confirm your upcoming interview.'],
      details: [{ label: 'Role', value: '{{jobTitle}}' }, { label: 'Format', value: '{{interviewType}}' }, { label: 'Date', value: '{{scheduledDate}}' }, { label: 'Time', value: '{{scheduledTime}}' }, { label: 'Location', value: '{{location}}' }],
      cta: { label: 'Join meeting', href: '{{meetingLink}}' },
      note: 'If you need to reschedule, reply to this email or contact the hiring team as soon as possible.',
    },
    {
      key: 'offer-letter', name: 'Job offer', category: 'HIRING',
      description: 'Sent to a candidate with the details of a job offer.',
      subject: 'Job offer — {{position}} at {{companyName}}',
      previewText: 'Congratulations! Review and respond to your offer from {{companyName}}.',
      variables: [v('candidateName', 'Candidate name'), v('jobTitle', 'Job title'), v('companyName', 'Company name'), v('position', 'Position'), v('department', 'Department'), v('salary', 'Salary'), v('joiningDate', 'Start date'), v('expiryDate', 'Offer expiry date'), v('managerName', 'Reports to', false), v('portalUrl', 'Candidate portal link')],
      pill: { label: 'Offer letter', tone: 'success' },
      title: 'Congratulations, {{candidateName}}!',
      paragraphs: ['We are thrilled to offer you the role of <strong>{{jobTitle}}</strong> at <strong>{{companyName}}</strong>.', 'Please review the details of your offer below:'],
      details: [{ label: 'Position', value: '{{position}}' }, { label: 'Department', value: '{{department}}' }, { label: 'Salary', value: '{{salary}}' }, { label: 'Start date', value: '{{joiningDate}}' }, { label: 'Offer expires', value: '{{expiryDate}}' }, { label: 'Reports to', value: '{{managerName}}' }],
      cta: { label: 'View &amp; respond to offer', href: '{{portalUrl}}', fallbackLink: true },
      note: 'This offer is confidential. Please don’t share its terms. If you have any questions, contact the HR team.',
    },
    {
      key: 'onboarding-started', name: 'Onboarding checklist ready', category: 'ONBOARDING',
      description: 'Sent to a new joiner when HR starts their onboarding checklist.',
      subject: 'Your onboarding checklist is ready',
      previewText: 'Sign in to review your onboarding tasks.',
      variables: [v('firstName', 'First name'), v('portalUrl', 'Onboarding link')],
      pill: { label: 'Onboarding', tone: 'success' },
      title: 'Your onboarding checklist is ready',
      paragraphs: ['Hi {{firstName}},', 'Your HR team has set up an onboarding checklist for you. Sign in to review your tasks and get started.'],
      cta: { label: 'Open onboarding', href: '{{portalUrl}}' },
    },

    // ── Tenant: compliance ──
    {
      key: 'document-expiry-alert', name: 'Employee documents expiring', category: 'COMPLIANCE',
      description: 'Digest sent to HR when employee documents are expired or about to expire.',
      subject: 'Compliance: {{totalItems}} document(s) need attention',
      previewText: '{{totalItems}} employee document(s) are expired or expiring soon.',
      variables: [v('totalItems', 'Number of documents'), v('expiredCount', 'Already expired'), v('expiringCount', 'Expiring soon'), v('documentsUrl', 'Employee documents link')],
      pill: { label: 'Compliance alert', tone: 'warning' },
      title: 'Employee documents need attention',
      paragraphs: ['<strong>{{totalItems}}</strong> document(s) are expired or expiring soon across your workspace.'],
      details: [{ label: 'Already expired', value: '{{expiredCount}}' }, { label: 'Expiring soon', value: '{{expiringCount}}' }],
      cta: { label: 'Review documents', href: '{{documentsUrl}}' },
      note: 'You can also find them in OrbitaHR under Compliance → Employee Documents.',
    },

    // ── General & marketing ──
    {
      key: 'general-announcement', name: 'General announcement', category: 'GENERAL',
      description: 'A flexible branded message with a heading, body and optional button, for one-off sends.',
      subject: '{{headline}}',
      previewText: '{{summary}}',
      variables: [v('name', 'Recipient name'), v('headline', 'Headline'), v('summary', 'Inbox preview text', false), v('message', 'Message'), v('ctaLabel', 'Button label'), v('ctaUrl', 'Button link')],
      title: '{{headline}}',
      paragraphs: ['Hi {{name}},', '{{message}}'],
      cta: { label: '{{ctaLabel}}', href: '{{ctaUrl}}' },
    },
    {
      key: 'marketing-feature-release', name: 'Feature release announcement', category: 'MARKETING',
      description: 'Marketing Hub starter: announce a new OrbitaHR release.',
      subject: 'Introducing OrbitaHR 2.0 — next-gen HRMS & automated payroll',
      previewText: 'Explore multi-currency payroll, automated shifts and enhanced compliance.',
      variables: [v('name', 'Recipient name', false)],
      pill: { label: 'What’s new', tone: 'brand' },
      title: 'OrbitaHR 2.0 is here',
      paragraphs: ['Hi {{name}},', 'Supercharge your team operations with intelligent automation. Here’s what’s new in this release:'],
      bullets: [
        '<strong>Automated multi-jurisdiction payroll:</strong> run compliant salary distributions and deduction roll-ups in seconds.',
        '<strong>Intelligent shift scheduling:</strong> detect overnight shift roll-overs and overtime triggers automatically.',
        '<strong>Safe leave balances:</strong> no risk of double-spending annual leave.',
      ],
      cta: { label: 'Schedule a live walkthrough', href: `${siteUrl}/demo` },
      footer: `You’re receiving this because you’re interested in OrbitaHR.<br /><a href="${siteUrl}" style="color:${TEAL}">orbitahr.app</a> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${TEAL}">${SUPPORT_EMAIL}</a>`,
    },
    {
      key: 'marketing-webinar-invite', name: 'Webinar invitation', category: 'MARKETING',
      description: 'Marketing Hub starter: invite leads to a live webinar.',
      subject: 'Exclusive webinar: Building high-performance remote teams in 2026',
      previewText: 'Join industry experts to discuss modern headcount planning and retention.',
      variables: [v('name', 'Recipient name', false), v('eventDate', 'Date and time'), v('registerUrl', 'Registration link')],
      pill: { label: 'Live workshop', tone: 'brand' },
      title: 'Modern workforce strategy',
      paragraphs: [
        'Hi {{name}},',
        'Managing distributed teams requires real-time visibility into attendance, morale and performance — without micro-management.',
        'In this 45-minute masterclass we’ll cover practical techniques to streamline onboarding, cut payroll processing time and stay compliant.',
      ],
      details: [{ label: 'When', value: '{{eventDate}}' }, { label: 'Format', value: 'Online · interactive Q&amp;A' }],
      cta: { label: 'Reserve your free spot', href: '{{registerUrl}}' },
      footer: `You’re receiving this because you’re interested in OrbitaHR.<br /><a href="${siteUrl}" style="color:${TEAL}">orbitahr.app</a> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${TEAL}">${SUPPORT_EMAIL}</a>`,
    },
    {
      key: 'marketing-payroll-guide', name: 'Payroll automation guide', category: 'MARKETING',
      description: 'Marketing Hub starter: nurture email about payroll automation.',
      subject: 'How to cut your monthly payroll run from days to minutes',
      previewText: 'A step-by-step guide to automated allowances, tax formulas and bank files.',
      variables: [v('name', 'Recipient name', false)],
      pill: { label: 'Guide', tone: 'success' },
      title: 'Payroll made effortless',
      paragraphs: ['Hi {{name}},', 'Manual payroll spreadsheets introduce errors, delay payouts and frustrate employees. With OrbitaHR’s automated payroll engine:'],
      bullets: [
        'Tax and deduction components update automatically.',
        'Salary revision history is tracked with a full audit trail.',
        'One-click exports are ready for your bank and accounting tools.',
      ],
      cta: { label: 'See payroll in action', href: `${siteUrl}/demo` },
      footer: `You’re receiving this because you’re interested in OrbitaHR.<br /><a href="${siteUrl}" style="color:${TEAL}">orbitahr.app</a> · <a href="mailto:${SUPPORT_EMAIL}" style="color:${TEAL}">${SUPPORT_EMAIL}</a>`,
    },
  ];
}

/**
 * Build the full seed catalog. Pass the website theme (see `emailThemeFromSiteColors`) so the emails
 * match the site's current palette. HTML is sanitized exactly as the template editor would store it.
 */
export function buildEmailTemplateSeeds(theme: EmailTheme = EMAIL_THEME): EmailTemplateSeed[] {
  return templateSpecs(SITE_URL, theme.primary).map((spec) => {
    const seed: EmailTemplateSeed = {
      key: spec.key,
      name: spec.name,
      category: spec.category,
      description: spec.description,
      subject: spec.subject,
      previewText: spec.previewText,
      htmlBody: sanitizeEmailHtml(renderBrandedEmail(spec, { theme })),
      textBody: renderBrandedEmailText(spec),
      variables: spec.variables,
    };
    const declared = new Set([...seed.variables.map((variable) => variable.key), EMAIL_LOGO_VARIABLE]);
    const undeclared = referencedVariables(seed.subject, seed.previewText, seed.htmlBody, seed.textBody).filter((key) => !declared.has(key));
    if (undeclared.length) throw new Error(`Email template seed "${seed.key}" uses undeclared variables: ${undeclared.join(', ')}`);
    return seed;
  });
}

/** Marks rows created by the seed so later seeds can refresh them until an admin edits them. */
export const EMAIL_TEMPLATE_SEED_OWNER = 'system:seed';
