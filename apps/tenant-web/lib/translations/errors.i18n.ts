/** Error and fallback page translations (en/fr/es). */
export const errorsI18n = {
  en: {
    offline: {
      title: "You are offline",
      description: "WorkSyncPro cannot reach the server right now. Check your connection and try again. Pending clock-ins will sync automatically when you are back online.",
      try_again: "Try again",
      checkin_page: "Check-in page",
      footer: "Previously loaded pages remain available offline.",
    },
    "missing-pages": {
      title: "Page not found",
      description: "The page you are looking for doesn't exist or has been moved.",
      back_home: "Back to Home",
    },
    guard: {
      title: "Feature Not Available",
      description: "The {{module}} module is not enabled on your plan. Contact your workspace administrator to upgrade.",
    },
    modules: {
      recruitment: "Recruitment",
      job_api_tester: "Jobs API test console",
    },
    boundary: {
      title: "Something went wrong",
      description: "An unexpected error occurred. Try refreshing — if it persists, contact support.",
      try_again: "Try again",
      go_home: "Go to Home",
    },
  },
  fr: {
    offline: {
      title: "Vous êtes hors ligne",
      description: "WorkSyncPro ne peut pas joindre le serveur pour le moment. Vérifiez votre connexion et réessayez. Les pointages en attente se synchroniseront automatiquement lorsque vous serez à nouveau en ligne.",
      try_again: "Réessayer",
      checkin_page: "Page de pointage",
      footer: "Les pages déjà chargées restent disponibles hors ligne.",
    },
    "missing-pages": {
      title: "Page non trouvée",
      description: "La page que vous recherchez n'existe pas ou a été déplacée.",
      back_home: "Retour à l'accueil",
    },
    guard: {
      title: "Fonctionnalité non disponible",
      description: "Le module {{module}} n'est pas activé sur votre forfait. Contactez l'administrateur de l'espace de travail pour une mise à niveau.",
    },
    modules: {
      recruitment: "Recrutement",
      job_api_tester: "Console de test API emplois",
    },
    boundary: {
      title: "Un problème est survenu",
      description: "Une erreur inattendue s'est produite. Essayez de rafraîchir la page — si le problème persiste, contactez le support.",
      try_again: "Réessayer",
      go_home: "Retour à l'accueil",
    },
  },
  es: {
    offline: {
      title: "Estás sin conexión",
      description: "WorkSyncPro no puede conectarse al servidor ahora. Revisa tu conexión e inténtalo de nuevo. Los registros pendientes se sincronizarán automáticamente cuando vuelvas a estar en línea.",
      try_again: "Intentar de nuevo",
      checkin_page: "Página de registro",
      footer: "Las páginas cargadas anteriormente están disponibles sin conexión.",
    },
    "missing-pages": {
      title: "Página no encontrada",
      description: "La página que buscas no existe o ha sido movida.",
      back_home: "Volver al inicio",
    },
    guard: {
      title: "Función no disponible",
      description: "El módulo {{module}} no está habilitado en su plan. Contacte al administrador del espacio de trabajo para actualizar.",
    },
    modules: {
      recruitment: "Reclutamiento",
      job_api_tester: "Consola de prueba API de empleos",
    },
    boundary: {
      title: "Algo salió mal",
      description: "Ocurrió un error inesperado. Intente actualizar; si persiste, contacte al soporte técnico.",
      try_again: "Intentar de nuevo",
      go_home: "Ir al inicio",
    },
  },
} as const;
