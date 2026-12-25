// Hex equivalents of the light theme in apps/web/src/app/globals.css.
// Email clients don't reliably support CSS variables or oklch().
const colors = {
  background: '#fbfaf6',
  foreground: '#08131c',
  card: '#ffffff',
  primary: '#006063',
  muted: '#50606c',
  border: '#d3dce1',
};

const fontFamily =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

interface Trip {
  title: string;
  destination: string;
  dates: string;
}

interface EmailLayout {
  heading: string;
  greeting: string;
  intro: string;
  trip: Trip;
  body: string;
  button: { label: string; url: string };
  footerLink: { text: string; label: string; url: string };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Collapses line breaks so user input can't add lines to a subject or text body. */
function singleLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Takes plain text only: every value is escaped here, so callers must not pass HTML. */
function emailLayout({
  heading,
  greeting,
  intro,
  trip,
  body,
  button,
  footerLink,
}: EmailLayout): string {
  const paragraph = `margin: 0 0 16px; font-size: 16px; color: ${colors.foreground};`;
  const detail = `margin: 4px 0 0; font-size: 14px; color: ${colors.muted};`;

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: ${colors.background}; font-family: ${fontFamily}; line-height: 1.6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${colors.background}">
      <tr>
        <td align="center" style="padding: 24px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px;">
            <tr>
              <td align="center" bgcolor="${colors.primary}" style="background-color: ${colors.primary}; padding: 24px; border-radius: 8px 8px 0 0; font-size: 24px; font-weight: 600; color: #ffffff;">
                TripTrack
              </td>
            </tr>
            <tr>
              <td bgcolor="${colors.card}" style="background-color: ${colors.card}; padding: 32px 24px; border: 1px solid ${colors.border}; border-top: 0; border-radius: 0 0 8px 8px;">
                <h1 style="margin: 0 0 16px; font-size: 22px; color: ${colors.foreground};">${escapeHtml(heading)}</h1>
                <p style="${paragraph}">${escapeHtml(greeting)}</p>
                <p style="${paragraph}">${escapeHtml(intro)}</p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 16px;">
                  <tr>
                    <td bgcolor="${colors.background}" style="background-color: ${colors.background}; padding: 16px; border: 1px solid ${colors.border}; border-radius: 8px;">
                      <p style="margin: 0; font-size: 18px; font-weight: 600; color: ${colors.foreground};">${escapeHtml(trip.title)}</p>
                      <p style="${detail}">${escapeHtml(trip.destination)}</p>
                      <p style="${detail}">${escapeHtml(trip.dates)}</p>
                    </td>
                  </tr>
                </table>
                <p style="${paragraph}">${escapeHtml(body)}</p>
                <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 24px auto;">
                  <tr>
                    <td bgcolor="${colors.primary}" style="background-color: ${colors.primary}; padding: 12px 28px; border-radius: 8px;">
                      <a href="${escapeHtml(button.url)}" style="font-size: 16px; font-weight: 600; color: #ffffff; text-decoration: none;">${escapeHtml(button.label)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin: 0; font-size: 14px; color: ${colors.muted}; text-align: center;">
                  ${escapeHtml(footerLink.text)} <a href="${escapeHtml(footerLink.url)}" style="color: ${colors.primary};">${escapeHtml(footerLink.label)}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding: 16px; font-size: 12px; color: ${colors.muted};">
                You're receiving this because someone invited you to a trip on TripTrack.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function tripText(trip: Trip): string {
  return [
    `Trip: ${singleLine(trip.title)}`,
    `Destination: ${singleLine(trip.destination)}`,
    `Dates: ${trip.dates}`,
  ].join('\n');
}

/** For people who already have an account and have been added to the trip. */
export function existingUserEmail({
  inviterName,
  inviteeName,
  trip,
  tripUrl,
}: {
  inviterName: string;
  inviteeName: string | null;
  trip: Trip;
  tripUrl: string;
}): EmailContent {
  const intro = `${singleLine(inviterName)} has added you to their trip on TripTrack:`;

  return {
    subject: `You've been invited to ${singleLine(trip.title)}`,
    html: emailLayout({
      heading: "You've been invited!",
      greeting: `Hi ${inviteeName || 'there'},`,
      intro,
      trip,
      body: 'View the trip details, see activities, and track the budget together.',
      button: { label: 'View trip', url: tripUrl },
      footerLink: { text: 'Or copy this link:', label: tripUrl, url: tripUrl },
    }),
    text: `${intro}\n\n${tripText(trip)}\n\nView the trip: ${tripUrl}`,
  };
}

/** For people who need to create an account before they can accept. */
export function newUserEmail({
  inviterName,
  trip,
  signupUrl,
  loginUrl,
}: {
  inviterName: string;
  trip: Trip;
  signupUrl: string;
  loginUrl: string;
}): EmailContent {
  const intro = `${singleLine(inviterName)} wants you to join their trip on TripTrack:`;

  return {
    subject: "You've been invited to join TripTrack",
    html: emailLayout({
      heading: "Join your friend's trip!",
      greeting: 'Hi there,',
      intro,
      trip,
      body: 'TripTrack helps groups plan activities and track budgets in one place. Create your free account to join the trip.',
      button: { label: 'Sign up and join trip', url: signupUrl },
      footerLink: { text: 'Already have an account?', label: 'Log in here', url: loginUrl },
    }),
    text: `${intro}\n\n${tripText(trip)}\n\nCreate your free account to join: ${signupUrl}\n\nAlready have an account? Log in: ${loginUrl}`,
  };
}
