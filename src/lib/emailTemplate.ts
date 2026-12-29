// The design shared by every email: sign-in links, email verification, password resets & email changes.

import { VERIFICATION_LINK_EXPIRY_HOURS } from '@/lib/constants';

type EmailContent = {
    heading: string; // e.g. "Verify your email"
    // Displayed below the heading: a button, a code, or neither
    button?: string; // The button's label
    url?: string; // Where the button leads
    code?: string;
    note: string; // Displayed below those, e.g. when the link expires
    ignoreNote?: string; // Replaces 'IGNORE_NOTE', for emails which shouldn't be ignored
};

const LOGO_URL = `${process.env.NEXT_PUBLIC_PRODUCTION_URL}/icon-192.png`; // Not logo.webp, as some email apps can't display it
const IGNORE_NOTE = "If you didn't request this email, you can safely ignore it.";

const COLOR = {
    background: '#ffffff', // white
    text: '#000000', // black
    mainBackground: '#a6a09b', // stone-400 (tailwinds color palette)
    button: '#f97316', // Matches 'brandColor' in auth.ts
};
const FONT = 'font-family: Helvetica, Arial, sans-serif;';

// 'note' for verifying a new account's email address
export const UNVERIFIED_ACCOUNT_NOTE = `This link expires in ${VERIFICATION_LINK_EXPIRY_HOURS} hours. If you don't use it by then, your account will expire too, and you'll need to sign up again.`;

// Returns the 'html' & 'text' for an email. 'text' is for email apps that don't display HTML.
export function buildEmail({ heading, button, url, code, note, ignoreNote = IGNORE_NOTE }: EmailContent): {
    html: string;
    text: string;
} {
    let action = '';
    if (url !== undefined && button !== undefined) {
        action = `    <tr>
      <td align="center" style="padding: 10px 0;">
        <table border="0" cellspacing="0" cellpadding="0">
          <tr>
            <td align="center" style="border-radius: 5px;" bgcolor="${COLOR.button}"><a href="${escapeHtml(url)}"
                target="_blank"
                style="font-size: 18px; ${FONT} color: ${COLOR.text}; text-decoration: none; border-radius: 5px; padding: 10px 20px; border: 1px solid ${COLOR.button}; display: inline-block; font-weight: bold;">${escapeHtml(button)}</a></td>
          </tr>
        </table>
      </td>
    </tr>
`;
    } else if (code !== undefined) {
        action = `    <tr>
      <td align="center" style="padding: 10px 0; font-size: 32px; font-weight: bold; letter-spacing: 6px; ${FONT} color: ${COLOR.text};">
        ${escapeHtml(code)}
      </td>
    </tr>
`;
    }

    const html = `
<body style="background: ${COLOR.background};">
  <table width="100%" border="0" cellspacing="20" cellpadding="0"
    style="background: ${COLOR.mainBackground}; max-width: 600px; margin: auto; border-radius: 10px;">
    <tr>
      <td align="center" style="padding: 20px 0 0 0;">
        <img src="${LOGO_URL}" alt="LoganLifts" width="120" height="120" style="border-radius: 10px;" />
      </td>
    </tr>
    <tr>
      <td align="center" style="padding: 10px 0; font-size: 22px; ${FONT} color: ${COLOR.text};">
        ${escapeHtml(heading)}
      </td>
    </tr>
${action}    <tr>
      <td align="center"
        style="padding: 0 0 10px 0; font-size: 16px; line-height: 22px; ${FONT} color: ${COLOR.text};">
        ${escapeHtml(note)}<br />${escapeHtml(ignoreNote)}
      </td>
    </tr>
  </table>
</body>
`;

    return { html, text: `${[heading, url ?? code].filter(Boolean).join('\n')}\n\n${note}\n${ignoreNote}\n` };
}

function escapeHtml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
