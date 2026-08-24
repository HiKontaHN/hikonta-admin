// lib/email-templates.ts
// Plantilla HTML para el correo que manda lib/mailer.ts. Usa tablas y
// estilos inline (no CSS externo/flexbox) a propósito: es lo único que
// Outlook de escritorio renderiza de forma confiable. El logo es texto +
// una cajita de color, no una imagen — así siempre se ve, incluso con
// "mostrar imágenes" bloqueado. Mismo patrón que lib/email-templates.ts
// en hikonta-partners, con la marca de Partners (los correos de
// activación son sobre esa cuenta, aunque salgan desde el admin).

const BRAND_BLUE = "#1455F6";
const TEXT_DARK = "#17181C";
const TEXT_MUTED = "#6C7280";
const BORDER = "#E7E9EE";
const BG = "#F1F3F6";

function emailShell({ previewText, bodyHtml }: { previewText: string; bodyHtml: string }): string {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>HiKonta Partners</title>
  </head>
  <body style="margin:0; padding:0; background-color:${BG}; font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none; max-height:0; overflow:hidden; opacity:0;">${previewText}</div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BG}; padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="width:480px; max-width:100%; background-color:#ffffff; border:1px solid ${BORDER}; border-radius:16px;">
            <tr>
              <td style="padding:36px 32px 8px 32px;">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="background-color:${BRAND_BLUE}; border-radius:8px; width:32px; height:32px; text-align:center; vertical-align:middle;">
                      <span style="color:#ffffff; font-weight:700; font-size:16px; line-height:32px;">hi</span>
                    </td>
                    <td style="padding-left:8px; color:${TEXT_DARK}; font-weight:700; font-size:18px;">HiKonta Partners</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px 36px 32px;">
                ${bodyHtml}
              </td>
            </tr>
          </table>

          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="width:480px; max-width:100%;">
            <tr>
              <td style="padding:20px 32px 0 32px; color:${TEXT_MUTED}; font-size:12px; line-height:1.6; text-align:center;">
                © ${new Date().getFullYear()} HiKonta Partners. Parte del ecosistema HiKonta.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function ctaButton(label: string, href: string): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 16px 0;">
      <tr>
        <td style="background-color:${BRAND_BLUE}; border-radius:12px;">
          <a href="${href}" target="_blank" rel="noopener"
             style="display:inline-block; padding:14px 28px; color:#ffffff; font-weight:700; font-size:15px; text-decoration:none;">
            ${label}
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:0; color:${TEXT_MUTED}; font-size:12px; line-height:1.6;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br />
      <a href="${href}" target="_blank" rel="noopener" style="color:${BRAND_BLUE}; word-break:break-all;">${href}</a>
    </p>`;
}

export function partnerActivatedTemplate({
  partnerName,
  loginLink,
}: {
  partnerName: string;
  loginLink: string;
}): { subject: string; html: string; text: string } {
  const bodyHtml = `
    <h1 style="margin:0 0 12px 0; color:${TEXT_DARK}; font-size:22px; font-weight:700;">Tu cuenta ya está activa 🎉</h1>
    <p style="margin:0; color:${TEXT_MUTED}; font-size:15px; line-height:1.6;">
      El equipo de HiKonta aprobó el acceso de <strong style="color:${TEXT_DARK};">${partnerName}</strong> al
      panel de partners. Ya podés entrar y ver el portafolio, la adopción y los reportes de tus
      emprendimientos vinculados.
    </p>
    ${ctaButton("Ir al panel", loginLink)}
    <p style="margin:0; color:${TEXT_MUTED}; font-size:12px; line-height:1.6;">
      Si no reconocés esta cuenta, podés ignorar este correo.
    </p>`;

  const text = [
    "Tu cuenta ya está activa — HiKonta Partners",
    "",
    `El equipo de HiKonta aprobó el acceso de ${partnerName} al panel de partners. Ya podés entrar y ver el portafolio, la adopción y los reportes de tus emprendimientos vinculados.`,
    "",
    `Ir al panel: ${loginLink}`,
    "",
    "Si no reconocés esta cuenta, podés ignorar este correo.",
  ].join("\n");

  return {
    subject: "Tu cuenta de HiKonta Partners ya está activa",
    html: emailShell({ previewText: "Tu acceso al panel de partners fue aprobado.", bodyHtml }),
    text,
  };
}
