import { EMAIL_LOGO_PLACEHOLDER, EMAIL_THEME as T } from '@orbitahr/shared-types';
import { FONT_STACK } from './helpers';

/** OrbitaHR logo row. The src placeholder is filled at send time (emailService) with the brand logo. */
const LOGO_ROW = `<tr><td style="padding:24px 28px 18px;border-bottom:1px solid ${T.divider};"><a href="https://orbitahr.app" target="_blank" rel="noopener noreferrer"><img src="${EMAIL_LOGO_PLACEHOLDER}" alt="OrbitaHR" width="148" height="44" style="display:block;width:148px;max-width:148px;height:auto;border:0;"></a></td></tr>`;

export function transactionalDocument(innerRowsHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="x-ua-compatible" content="ie=edge">
<title>OrbitaHR</title>
</head>
<body style="margin:0;padding:0;background-color:${T.page};-webkit-font-smoothing:antialiased;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:${T.page};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:${T.surface};border-radius:${T.cardRadius}px;overflow:hidden;border:1px solid ${T.border};border-top:4px solid ${T.primary};box-shadow:0 1px 3px rgba(4,11,50,0.06);">
        ${LOGO_ROW}
        ${innerRowsHtml}
      </table>
      <p style="margin:20px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:${T.muted};text-align:center;">
        Sent by OrbitaHR · HR &amp; workforce tools for your team
      </p>
    </td>
  </tr>
</table>
</body>
</html>`;
}

export function welcomeDocument(innerRowsHtml: string, companyName: string): string {
  const safeCompany = companyName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="x-ua-compatible" content="ie=edge">
<title>Welcome to ${safeCompany}</title>
</head>
<body style="margin:0;padding:0;background-color:${T.page};-webkit-font-smoothing:antialiased;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:${T.page};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:${T.surface};border-radius:${T.cardRadius}px;overflow:hidden;border:1px solid ${T.border};border-top:4px solid ${T.primary};box-shadow:0 1px 3px rgba(4,11,50,0.06);">
        ${LOGO_ROW}
        ${innerRowsHtml}
      </table>
      <p style="margin:20px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:${T.muted};text-align:center;">
        Sent by ${safeCompany} · HR &amp; workforce tools for your team
      </p>
    </td>
  </tr>
</table>
</body>
</html>`;
}
