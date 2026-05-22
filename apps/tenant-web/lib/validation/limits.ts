import { z } from "zod"

/**
 * Centralized, strict input-length and numeric limits for every tenant-web form.
 *
 * All forms validate through zod (react-hook-form + zodResolver, or `safeParse`
 * on submit). Reuse the field builders below so limits stay consistent and the
 * error messages read the same everywhere.
 *
 * Strict profile:
 *  - short text (names, titles, codes)       50–100 chars
 *  - medium text (subjects, locations, urls) 100–200 chars
 *  - long text (descriptions, notes, bodies) 500–1000 chars
 *  - numbers get realistic min/max bounds
 */
export const LIMITS = {
  // text lengths
  TINY: 50, //   short codes, abbreviations
  NAME: 100, //  person / entity names, titles
  SHORT: 100, // single-line fields (category, location, serial)
  MEDIUM: 200, // subjects, single-line longer text, urls
  LONG: 1000, //  descriptions, notes, comments, message bodies
  BODY: 5000, //  longer free-text bodies
  RICH: 20000, // rich-text editor content (job descriptions, announcements)
  EMAIL: 254, //  RFC 5321 practical maximum
  PHONE: 20,
  URL: 300,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 128,

  // numeric bounds
  MONEY_MAX: 1_000_000_000, // currency amounts
  PERCENT_MAX: 100,
  COUNT_MAX: 100_000, // generic non-negative counts / quantities
  RATING_MAX: 5,
  YEAR_MIN: 1900,
  YEAR_MAX: 2200,
} as const

/** Required single-line text with a max length. */
export const requiredText = (label: string, max: number = LIMITS.NAME) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`)

/** Optional single-line text with a max length (empty string allowed). */
export const optionalText = (label: string, max: number = LIMITS.NAME) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .or(z.literal(""))

/** Required multi-line / long text with a max length. */
export const requiredLongText = (label: string, max: number = LIMITS.LONG) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`)

/** Optional multi-line / long text with a max length. */
export const optionalLongText = (label: string, max: number = LIMITS.LONG) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .or(z.literal(""))

/** Email field (required). */
export const emailField = (label = "Email") =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(LIMITS.EMAIL, `${label} must be at most ${LIMITS.EMAIL} characters`)
    .email("Enter a valid email address")

/** Optional email field. */
export const optionalEmailField = (label = "Email") =>
  z
    .string()
    .trim()
    .max(LIMITS.EMAIL, `${label} must be at most ${LIMITS.EMAIL} characters`)
    .email("Enter a valid email address")
    .optional()
    .or(z.literal(""))

/** Optional phone field. */
export const optionalPhoneField = (label = "Phone") =>
  z
    .string()
    .trim()
    .max(LIMITS.PHONE, `${label} must be at most ${LIMITS.PHONE} characters`)
    .optional()
    .or(z.literal(""))

/** Password field with strict min/max. */
export const passwordField = () =>
  z
    .string()
    .min(LIMITS.PASSWORD_MIN, `Password must be at least ${LIMITS.PASSWORD_MIN} characters`)
    .max(LIMITS.PASSWORD_MAX, `Password must be at most ${LIMITS.PASSWORD_MAX} characters`)

/**
 * Money amount kept as a string (matches `<input type="number">` form state).
 * Empty string is allowed for optional fields; non-empty must parse and stay
 * within [0, MONEY_MAX].
 */
export const optionalMoneyString = (label = "Amount") =>
  z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => v == null || v === "" || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= LIMITS.MONEY_MAX),
      `${label} must be a number between 0 and ${LIMITS.MONEY_MAX.toLocaleString()}`,
    )

/** Required money number with strict bounds. */
export const moneyNumber = (label = "Amount") =>
  z
    .number({ invalid_type_error: `${label} must be a number` })
    .min(0, `${label} cannot be negative`)
    .max(LIMITS.MONEY_MAX, `${label} is too large`)

/** Non-negative integer count with a strict upper bound. */
export const countNumber = (label = "Value", max: number = LIMITS.COUNT_MAX) =>
  z
    .number({ invalid_type_error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(max, `${label} must be at most ${max}`)

/**
 * Validate plain (useState-managed) form state against a zod schema on submit.
 * Returns the parsed value on success, or a field-keyed error map plus the
 * first error message (handy for a toast) on failure.
 */
export function validateForm<T extends z.ZodTypeAny>(schema: T, data: unknown): {
  success: boolean
  data?: z.infer<T>
  errors: Record<string, string>
  firstError?: string
} {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data, errors: {} }
  }
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_form"
    if (!errors[key]) errors[key] = issue.message
  }
  return { success: false, errors, firstError: result.error.issues[0]?.message }
}
