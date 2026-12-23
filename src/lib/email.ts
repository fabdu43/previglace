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
  await transport.sendMail({ from: process.env.MAIL_FROM ?? `PréviGlace <${process.env.SMTP_USER ?? 'bonjour@previglace.fr'}>`, to: a, subject: sujet, text: texte });
}

export const emails = {
  bienvenue: (prenom: string, lien: string) => ({
    sujet: 'Bienvenue sur PréviGlace : confirme ton adresse',
    texte: `Bonjour ${prenom},\n\nTon compte PréviGlace est créé. Confirme ton adresse e-mail en cliquant sur ce lien :\n${lien}\n\nÀ très vite,\nL’équipe PréviGlace`,
  }),
  reinitialisation: (lien: string) => ({
    sujet: 'PréviGlace : choisis un nouveau mot de passe',
    texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, clique sur ce lien (valable 1 heure) :\n${lien}\n\nSi tu n’as rien demandé, ignore ce message : ton mot de passe reste le même.\n\nL’équipe PréviGlace`,
  }),
};
