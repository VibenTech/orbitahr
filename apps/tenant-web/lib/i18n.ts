import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initZodI18n } from './zod-i18n';

// Import all feature-based translations
import { commonI18n } from './translations/common.i18n';
import { authI18n } from './translations/auth.i18n';
import { dashboardI18n } from './translations/dashboard.i18n';
import { employeesI18n } from './translations/employees.i18n';
import { attendanceI18n } from './translations/attendance.i18n';
import { payrollI18n } from './translations/payroll.i18n';
import { recruitmentI18n } from './translations/recruitment.i18n';
import { projectsI18n } from './translations/projects.i18n';
import { leaveI18n } from './translations/leave.i18n';
import { settingsI18n } from './translations/settings.i18n';
import { assetsI18n } from './translations/assets.i18n';
import { announcementsI18n } from './translations/announcements.i18n';
import { analyticsI18n } from './translations/analytics.i18n';
import { performanceI18n } from './translations/performance.i18n';
import { cultureI18n } from './translations/culture.i18n';
import { documentsI18n } from './translations/documents.i18n';
import { expensesI18n } from './translations/expenses.i18n';
import { onboardingI18n } from './translations/onboarding.i18n';
import { offboardingI18n } from './translations/offboarding.i18n';
import { timesheetI18n } from './translations/timesheet.i18n';
import { overtimeI18n } from './translations/overtime.i18n';
import { shiftsI18n } from './translations/shifts.i18n';
import { auditLogsI18n } from './translations/audit-logs.i18n';
import { devTestI18n } from './translations/dev-test.i18n';
import { notificationsI18n } from './translations/notifications.i18n';
import { navigationI18n } from './translations/navigation.i18n';
import { marketingI18n } from './translations/marketing.i18n';
import { errorsI18n } from './translations/errors.i18n';
import { benefitsI18n } from './translations/benefits.i18n';
import { disciplinaryI18n } from './translations/disciplinary.i18n';
import { communicationI18n } from './translations/communication.i18n';
import { wellnessI18n } from './translations/wellness.i18n';
import { successionI18n } from './translations/succession.i18n';
import { workforceI18n } from './translations/workforce.i18n';
import { complianceI18n } from './translations/compliance.i18n';



/**
 * Resources are organized by language, then by namespace.
 * We use 'translation' as the default namespace.
 */
const resources = {
  en: {
    translation: {
      ...commonI18n.en,
      ...authI18n.en,
      ...dashboardI18n.en,
      ...employeesI18n.en,
      ...attendanceI18n.en,
      ...payrollI18n.en,
      ...recruitmentI18n.en,
      ...projectsI18n.en,
      ...leaveI18n.en,
      ...settingsI18n.en,
      ...assetsI18n.en,
      ...announcementsI18n.en,
      ...analyticsI18n.en,
      ...performanceI18n.en,
      ...cultureI18n.en,
      ...documentsI18n.en,
      ...expensesI18n.en,
      ...onboardingI18n.en,
      ...offboardingI18n.en,
      ...timesheetI18n.en,
      ...overtimeI18n.en,
      ...shiftsI18n.en,
      ...auditLogsI18n.en,
      ...devTestI18n.en,
      ...notificationsI18n.en,
      ...navigationI18n.en,
      "public": marketingI18n.en,
      ...errorsI18n.en,
      ...benefitsI18n.en,
      ...disciplinaryI18n.en,
      ...communicationI18n.en,
      ...wellnessI18n.en,
      ...successionI18n.en,
      ...workforceI18n.en,
      ...complianceI18n.en,
    },
    attendance: attendanceI18n.en.attendance,
    benefits: benefitsI18n.en.benefits,
    payroll: payrollI18n.en.payroll,
  },
  fr: {
    translation: {
      ...commonI18n.fr,
      ...authI18n.fr,
      ...dashboardI18n.fr,
      ...employeesI18n.fr,
      ...attendanceI18n.fr,
      ...payrollI18n.fr,
      ...recruitmentI18n.fr,
      ...projectsI18n.fr,
      ...leaveI18n.fr,
      ...settingsI18n.fr,
      ...assetsI18n.fr,
      ...announcementsI18n.fr,
      ...analyticsI18n.fr,
      ...performanceI18n.fr,
      ...cultureI18n.fr,
      ...documentsI18n.fr,
      ...expensesI18n.fr,
      ...onboardingI18n.fr,
      ...offboardingI18n.fr,
      ...timesheetI18n.fr,
      ...overtimeI18n.fr,
      ...shiftsI18n.fr,
      ...auditLogsI18n.fr,
      ...devTestI18n.fr,
      ...notificationsI18n.fr,
      ...navigationI18n.fr,
      "public": marketingI18n.fr,
      ...errorsI18n.fr,
      ...benefitsI18n.fr,
      ...disciplinaryI18n.fr,
      ...communicationI18n.fr,
      ...wellnessI18n.fr,
      ...successionI18n.fr,
      ...workforceI18n.fr,
      ...complianceI18n.fr,
    },
    attendance: attendanceI18n.fr.attendance,
    benefits: benefitsI18n.fr.benefits,
    payroll: payrollI18n.fr.payroll,
  },
  es: {
    translation: {
      ...commonI18n.es,
      ...authI18n.es,
      ...dashboardI18n.es,
      ...employeesI18n.es,
      ...attendanceI18n.es,
      ...payrollI18n.es,
      ...recruitmentI18n.es,
      ...projectsI18n.es,
      ...leaveI18n.es,
      ...settingsI18n.es,
      ...assetsI18n.es,
      ...announcementsI18n.es,
      ...analyticsI18n.es,
      ...performanceI18n.es,
      ...cultureI18n.es,
      ...documentsI18n.es,
      ...expensesI18n.es,
      ...onboardingI18n.es,
      ...offboardingI18n.es,
      ...timesheetI18n.es,
      ...overtimeI18n.es,
      ...shiftsI18n.es,
      ...auditLogsI18n.es,
      ...devTestI18n.es,
      ...notificationsI18n.es,
      ...navigationI18n.es,
      "public": marketingI18n.es,
      ...errorsI18n.es,
      ...benefitsI18n.es,
      ...disciplinaryI18n.es,
      ...communicationI18n.es,
      ...wellnessI18n.es,
      ...successionI18n.es,
      ...workforceI18n.es,
      ...complianceI18n.es,
    },
    attendance: attendanceI18n.es.attendance,
    benefits: benefitsI18n.es.benefits,
    payroll: payrollI18n.es.payroll,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss
    },
    detection: {
      order: ['localStorage', 'cookie', 'navigator'],
      caches: ['localStorage', 'cookie'],
    }
  });

// Initialize Zod global error map with i18next
initZodI18n(i18n.t.bind(i18n));

export default i18n;
