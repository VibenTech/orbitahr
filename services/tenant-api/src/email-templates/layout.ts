import { FONT_STACK } from './helpers';

export function transactionalDocument(innerRowsHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="x-ua-compatible" content="ie=edge">
<title>WorkSyncPro</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;-webkit-font-smoothing:antialiased;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f4f5;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        ${innerRowsHtml}
      </table>
      <p style="margin:20px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:#71717a;text-align:center;">
        Sent by WorkSyncPro · HR &amp; workforce tools for your team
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
<body style="margin:0;padding:0;background-color:#f4f4f5;-webkit-font-smoothing:antialiased;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#f4f4f5;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7;box-shadow:0 1px 3px rgba(0,0,0,0.06);">
        ${innerRowsHtml}
      </table>
      <p style="margin:20px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:#71717a;text-align:center;">
        Sent by ${safeCompany} · HR &amp; workforce tools for your team
      </p>
    </td>
  </tr>
</table>
</body>
</html>`;
}
