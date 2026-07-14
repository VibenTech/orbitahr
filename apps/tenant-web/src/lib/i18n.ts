import { orgChartTranslations, type OrgChartTranslationKey } from "./translations/org-chart.i18n";

const translations = {
  orgChart: orgChartTranslations,
};

type FeatureCatalog = typeof translations;

export function t<F extends keyof FeatureCatalog, K extends keyof FeatureCatalog[F]>(
  feature: F,
  key: K,
  params?: Record<string, string | number>,
): string {
  const dictionary = translations[feature];
  if (!dictionary) return String(key);
  let template: string = (dictionary as any)[key] ?? String(key);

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
  };
}
