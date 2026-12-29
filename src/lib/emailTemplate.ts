// The design shared by every email: sign-in links, email verification & password resets.

type EmailContent = {
    heading: string; // e.g. "Verify your email"
    button: string; // The button's label
    url: string; // Where the button leads
    note: string; // Displayed below the button, e.g. when the link expires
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

// Returns the 'html' & 'text' for an email. 'text' is for email apps that don't display HTML.
export function buildEmail({ heading, button, url, note }: EmailContent): { html: string; text: string } {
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
    <tr>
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
    <tr>
      <td align="center"
        style="padding: 0 0 10px 0; font-size: 16px; line-height: 22px; ${FONT} color: ${COLOR.text};">
        ${escapeHtml(note)}<br />${escapeHtml(IGNORE_NOTE)}
      </td>
    </tr>
  </table>
</body>
`;

    return { html, text: `${heading}\n${url}\n\n${note}\n${IGNORE_NOTE}\n` };
}

function escapeHtml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
