import 'server-only';
import nodemailer from 'nodemailer';

/**
 * Envoi d'e-mails par le serveur de messagerie de previglace.fr (SMTP).
 * Sans SMTP configuré (développement), le message est affiché dans la console.
 */
export async function envoyerEmail(a: string, sujet: string, texte: string) {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.info(`[e-mail non envoyé, SMTP non configuré] À : ${a}\nSujet : ${sujet}\n${texte}`);
    return;
  }
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const expediteur = process.env.SMTP_USER ?? 'bonjour@previglace.fr';
  await transport.sendMail({
    from: process.env.MAIL_FROM ?? `PréviGlace <${expediteur}>`,
    replyTo: expediteur,
    to: a,
    subject: sujet,
    // Version texte + version HTML simple : les messageries (Outlook surtout) se méfient des mails sans HTML.
    text: `${texte}\n\n--\nPréviGlace · https://previglace.fr\nTu reçois ce message car un compte PréviGlace a été créé avec cette adresse.`,
    html: versHtml(texte),
  });
}

const echapper = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Mise en forme HTML sobre : paragraphes, et les liens deviennent un bouton. */
export function versHtml(texte: string): string {
  const blocs = texte.split(/\n\n+/).map((b) => {
    const lien = b.trim().match(/^https?:\/\/\S+$/);
    if (lien) return `<p style="margin:24px 0"><a href="${echapper(lien[0])}" style="background:#c8102e;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold;display:inline-block">Ouvrir le lien</a></p><p style="font-size:12px;color:#777">Si le bouton ne marche pas, copie ce lien : ${echapper(lien[0])}</p>`;
    return `<p>${b.split('\n').map((l) => (/^https?:\/\/\S+$/.test(l.trim()) ? `<a href="${echapper(l.trim())}">${echapper(l.trim())}</a>` : echapper(l))).join('<br>')}</p>`;
  });
  return `<!doctype html><html lang="fr"><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:560px;margin:0 auto;padding:20px">
<p style="font-size:22px;font-weight:bold;margin:0 0 20px">Prévi<span style="color:#c8102e">Glace</span></p>
${blocs.join('\n')}
<hr style="border:none;border-top:1px solid #eee;margin:28px 0 12px"><p style="font-size:12px;color:#777">PréviGlace · <a href="https://previglace.fr" style="color:#777">previglace.fr</a><br>Tu reçois ce message car un compte PréviGlace a été créé avec cette adresse.</p></body></html>`;
}

export const emails = {
  bienvenue: (prenom: string, lien: string) => ({
    sujet: 'Bienvenue sur PréviGlace : confirme ton adresse',
    texte: `Bonjour ${prenom},\n\nTon compte PréviGlace est créé. Confirme ton adresse e-mail avec le lien ci-dessous :\n\n${lien}\n\nÀ très vite,\nL’équipe PréviGlace`,
  }),
  reinitialisation: (lien: string) => ({
    sujet: 'PréviGlace : choisis un nouveau mot de passe',
    texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, utilise le lien ci-dessous (valable 1 heure) :\n\n${lien}\n\nSi tu n’as rien demandé, ignore ce message : ton mot de passe reste le même.\n\nL’équipe PréviGlace`,
  }),
};
