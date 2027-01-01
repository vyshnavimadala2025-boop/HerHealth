/**
 * Recognises a database that lacks a feature's tables or functions, so the
 * UI can say "not available here" calmly instead of showing a red error.
 *
 * In this repo that happens when held migrations (0028+, such as the SIRILA
 * Intelligence tables and admin_ai_safety_metrics) haven't been applied
 * (RQ-05). Once they're applied and the feature is enabled in
 * featureAvailability.ts, the same calls succeed and pages show real data.
 * (SIRILA Intelligence reads are also skipped entirely while the feature
 * isn't enabled: see features/aiIntelligence/aiReadGuard.ts.)
 *
 * Codes:
 * - PGRST202: PostgREST can't find the function (HTTP 404)
 * - PGRST205: PostgREST can't find the table or view (HTTP 404)
 * - 42P01: Postgres undefined_table
 * - 42883: Postgres undefined_function
 *
 * Permission errors (42501), network failures and every other error are NOT
 * included: those stay real errors with a retry.
 */
const MISSING_SCHEMA_CODES = new Set(['PGRST202', 'PGRST205', '42P01', '42883'])

export function isMissingSchemaError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) return false
  const code = (error as { code: unknown }).code
  return typeof code === 'string' && MISSING_SCHEMA_CODES.has(code)
}

/** Thrown by services when the feature's tables or functions aren't in this database. */
export class FeatureUnavailableError extends Error {
  constructor(message = 'This feature isn’t available here yet.') {
    super(message)
    this.name = 'FeatureUnavailableError'
  }
}

export function isFeatureUnavailableError(error: unknown): error is FeatureUnavailableError {
  return error instanceof FeatureUnavailableError
}
