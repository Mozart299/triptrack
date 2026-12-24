export function isErrorWithMessage(
  error: unknown,
): error is { message: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

const CONNECTION_MESSAGE =
  "We couldn't reach the server. Check your connection and try again.";

// Supabase Auth error codes and Postgres/PostgREST codes users can act on.
const MESSAGES_BY_CODE: Record<string, string> = {
  invalid_credentials: 'Email or password is incorrect.',
  email_not_confirmed:
    'Please confirm your email first. Check your inbox for the link.',
  user_already_exists:
    'An account with this email already exists. Try signing in instead.',
  email_exists:
    'An account with this email already exists. Try signing in instead.',
  weak_password: 'Please choose a stronger password (at least 6 characters).',
  same_password: 'Your new password must be different from your current one.',
  over_email_send_rate_limit:
    'Too many emails sent. Please wait a few minutes and try again.',
  over_request_rate_limit:
    'Too many attempts. Please wait a few minutes and try again.',
  session_expired: 'Your session has expired. Please sign in again.',
  '42501': "You don't have permission to do that.",
  '23505': 'That already exists.',
};

/**
 * Turns any error into a message fit to show users. The original error is
 * logged for debugging; unknown errors get the caller's fallback.
 */
export function friendlyError(error: unknown, fallback: string): string {
  console.error(error);

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : undefined;
  if (code && MESSAGES_BY_CODE[code]) return MESSAGES_BY_CODE[code];

  const message = isErrorWithMessage(error) ? error.message : '';
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return CONNECTION_MESSAGE;
  }

  return fallback;
}
