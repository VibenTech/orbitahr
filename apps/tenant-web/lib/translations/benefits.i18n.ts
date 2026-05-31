/** Benefits management translations (en/fr/es). */
export const benefitsI18n = {
  en: {
    benefits: {
      title: "Employee Benefits",
      subtitle_admin: "Manage benefit plans and view employee enrollments.",
      subtitle_employee: "View and enroll in your employee benefits.",
      manage_plans: "Manage Plans",
      tabs: {
        my_plans: "My Plans",
        all_plans: "All Plans",
        enrollments: "Enrollments",
      },
      no_plans: "No plans found.",
      no_enrollments: "No enrollments found.",
      enroll: "Enroll",
      waive: "Waive",
      enrolled: "Enrolled",
      waived: "Waived",
      pending: "Pending",
      cancelled: "Cancelled",
      type: {
        HEALTH: "Health",
        DENTAL: "Dental",
        VISION: "Vision",
        PENSION: "Pension",
        LIFE_INSURANCE: "Life Insurance",
        OTHER: "Other",
      },
      dialogs: {
        add_plan: "Add Plan",
        edit_plan: "Edit Plan",
        delete_plan: "Delete Plan",
        delete_desc: "Are you sure you want to delete this benefit plan?",
      },
      toast: {
        enrolled: "Successfully enrolled in plan",
        waived: "Successfully waived plan",
        failed_enroll: "Failed to update enrollment",
      }
    },
  },
  fr: {
    benefits: {
      title: "Avantages sociaux",
      subtitle_admin: "Gérer les plans d'avantages sociaux et consulter les inscriptions des employés.",
      subtitle_employee: "Consultez et inscrivez-vous à vos avantages sociaux d'employé.",
      manage_plans: "Gérer les plans",
      tabs: {
        my_plans: "Mes plans",
        all_plans: "Tous les plans",
        enrollments: "Inscriptions",
      },
      no_plans: "Aucun plan trouvé.",
      no_enrollments: "Aucune inscription trouvée.",
      enroll: "S'inscrire",
      waive: "Renoncer",
      enrolled: "Inscrit",
      waived: "Renoncé",
      pending: "En attente",
      cancelled: "Annulé",
      type: {
        HEALTH: "Santé",
        DENTAL: "Dentaire",
        VISION: "Vision",
        PENSION: "Retraite",
        LIFE_INSURANCE: "Assurance vie",
        OTHER: "Autre",
      },
      dialogs: {
        add_plan: "Ajouter un plan",
        edit_plan: "Modifier le plan",
        delete_plan: "Supprimer le plan",
        delete_desc: "Êtes-vous sûr de vouloir supprimer ce plan d'avantages sociaux ?",
      },
      toast: {
        enrolled: "Inscription au plan réussie",
        waived: "Renonciation au plan réussie",
        failed_enroll: "Échec de la mise à jour de l'inscription",
      }
    },
  },
  es: {
    benefits: {
      title: "Beneficios para empleados",
      subtitle_admin: "Gestionar planes de beneficios y ver inscripciones de empleados.",
      subtitle_employee: "Ver e inscribirse en sus beneficios de empleado.",
      manage_plans: "Gestionar planes",
      tabs: {
        my_plans: "Mis planes",
        all_plans: "Todos los planes",
        enrollments: "Inscripciones",
      },
      no_plans: "No se encontraron planes.",
      no_enrollments: "No se encontraron inscripciones.",
      enroll: "Inscribirse",
      waive: "Renunciar",
      enrolled: "Inscrito",
      waived: "Renunciado",
      pending: "Pendiente",
      cancelled: "Cancelado",
      type: {
        HEALTH: "Salud",
        DENTAL: "Dental",
        VISION: "Visión",
        PENSION: "Pensión",
        LIFE_INSURANCE: "Seguro de vida",
        OTHER: "Otro",
      },
      dialogs: {
        add_plan: "Añadir plan",
        edit_plan: "Editar plan",
        delete_plan: "Eliminar plan",
        delete_desc: "¿Está seguro de que desea eliminar este plan de beneficios?",
      },
      toast: {
        enrolled: "Inscripción en el plan exitosa",
        waived: "Renuncia al plan exitosa",
        failed_enroll: "Error al actualizar la inscripción",
      }
    },
  },
} as const;
