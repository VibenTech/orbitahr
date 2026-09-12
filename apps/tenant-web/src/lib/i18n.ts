import { commonTranslations } from "./translations/common.i18n";
import { dashboardTranslations } from "./translations/dashboard.i18n";
import { employeesTranslations } from "./translations/employees.i18n";
import { attendanceTranslations } from "./translations/attendance.i18n";
import { leaveTranslations } from "./translations/leave.i18n";
import { payrollTranslations } from "./translations/payroll.i18n";
import { settingsTranslations } from "./translations/settings.i18n";
import { orgChartTranslations } from "./translations/org-chart.i18n";

export const translations = {
  common: commonTranslations,
  dashboard: dashboardTranslations,
  employees: employeesTranslations,
  attendance: attendanceTranslations,
  leave: leaveTranslations,
  payroll: payrollTranslations,
  settings: settingsTranslations,
  orgChart: orgChartTranslations,
} as const;

export type FeatureCatalog = typeof translations;
export type SupportedLocale = "en" | "es" | "fr" | "de" | "ar";

let currentLocale: SupportedLocale = "en";

export function setLocale(locale: SupportedLocale): void {
  currentLocale = locale;
}

export function getLocale(): SupportedLocale {
  return currentLocale;
}

export function t<F extends keyof FeatureCatalog, K extends keyof FeatureCatalog[F]>(
  feature: F,
  key: K,
  params?: Record<string, string | number>,
): string {
  const dictionary = translations[feature];
  if (!dictionary) return String(key);
  let template: string = String((dictionary as Record<string, string>)[key as string] ?? key);

  if (params) {
    for (const [pKey, pVal] of Object.entries(params)) {
      template = template.replace(new RegExp(`\\{${pKey}\\}`, "g"), String(pVal));
    }
  }

  return template;
}

export function useTranslation<F extends keyof FeatureCatalog>(feature: F) {
  return {
    t: <K extends keyof FeatureCatalog[F]>(key: K, params?: Record<string, string | number>) =>
      t(feature, key, params),
    locale: currentLocale,
  };
}
