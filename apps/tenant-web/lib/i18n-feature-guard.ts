/** Feature guard upgrade notice (en/fr/es). */
export const i18nFeatureGuard = {
  en: {
    features: {
      guard: {
        title: "Feature Not Available",
        description:
          "The {{module}} module is not enabled on your plan. Contact your workspace administrator to upgrade.",
      },
      modules: {
        recruitment: "Recruitment",
        job_api_tester: "Jobs API test console",
      },
    },
  },
  fr: {
    features: {
      guard: {
        title: "Fonctionnalité non disponible",
        description:
          "Le module {{module}} n'est pas activé sur votre forfait. Contactez l'administrateur de l'espace de travail pour une mise à niveau.",
      },
      modules: {
        recruitment: "Recrutement",
        job_api_tester: "Console de test API emplois",
      },
    },
  },
  es: {
    features: {
      guard: {
        title: "Función no disponible",
        description:
          "El módulo {{module}} no está habilitado en su plan. Contacte al administrador del espacio de trabajo para actualizar.",
      },
      modules: {
        recruitment: "Reclutamiento",
        job_api_tester: "Consola de prueba API de empleos",
      },
    },
  },
} as const
