import { z } from "zod"
import { i18n } from "i18next"

/**
 * A custom Zod error map that uses i18next for localization.
 */
export const makeZodI18nMap = (t: any) => {
  const customErrorMap: z.ZodErrorMap = (issue, ctx) => {
    let message: string

    switch (issue.code) {
      case z.ZodIssueCode.invalid_type:
        if (issue.received === "undefined") {
          message = t("validation.required", "Required field")
        } else {
          message = t("validation.invalid_type", {
            expected: issue.expected,
            received: issue.received,
            defaultValue: `Expected {{expected}}, received {{received}}`,
          })
        }
        break
      case z.ZodIssueCode.invalid_string:
        if (issue.validation === "email") {
          message = t("validation.invalid_email", "Invalid email address")
        } else if (issue.validation === "url") {
          message = t("validation.invalid_url", "Invalid URL")
        } else if (issue.validation === "uuid") {
          message = t("validation.invalid_uuid", "Invalid UUID")
        } else {
          message = issue.message || t("validation.invalid_string", "Invalid input")
        }
        break
      case z.ZodIssueCode.too_small:
        if (issue.type === "string") {
          message = t("validation.too_small_string", {
            min: issue.minimum,
            defaultValue: `Must be at least {{min}} characters`,
          })
        } else if (issue.type === "number") {
          message = t("validation.too_small_number", {
            min: issue.minimum,
            defaultValue: `Must be at least {{min}}`,
          })
        } else if (issue.type === "array") {
          message = t("validation.too_small_array", {
            min: issue.minimum,
            defaultValue: `Must have at least {{min}} items`,
          })
        } else {
          message = ctx.defaultError
        }
        break
      case z.ZodIssueCode.too_big:
        if (issue.type === "string") {
          message = t("validation.too_big_string", {
            max: issue.maximum,
            defaultValue: `Must be at most {{max}} characters`,
          })
        } else if (issue.type === "number") {
          message = t("validation.too_big_number", {
            max: issue.maximum,
            defaultValue: `Must be at most {{max}}`,
          })
        } else if (issue.type === "array") {
          message = t("validation.too_big_array", {
            max: issue.maximum,
            defaultValue: `Must have at most {{max}} items`,
          })
        } else {
          message = ctx.defaultError
        }
        break
      case z.ZodIssueCode.custom:
        message = issue.message || t("validation.invalid_input", "Invalid input")
        break
      default:
        message = ctx.defaultError
    }

    return { message }
  }

  return customErrorMap
}

/**
 * Initializes the global Zod error map.
 * Should be called after i18next is initialized.
 */
export function initZodI18n(t: any) {
  z.setErrorMap(makeZodI18nMap(t))
}
