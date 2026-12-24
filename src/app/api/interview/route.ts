import Anthropic from '@anthropic-ai/sdk';
import type { Projet } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { executer, une } from '@/lib/db';
import { CONNAISSANCES } from '@/lib/interview/connaissances';
import { CONSIGNES_INTERVIEW, executerOutil, lireInterview, memoirePourIA, OUTILS } from '@/lib/interview/interview';
import { type Formule } from '@/lib/formules';
import { completerProjet } from '@/lib/projet';
import { resumePourIA } from '@/lib/resume';

export const runtime = 'nodejs';
export const maxDuration = 120;

/**
 * Modèle et limite selon la formule payée : formule Dossier (149 €) sur Sonnet avec une limite plus serrée,
 * formules avec coaching (390 € et 990 €) sur Opus. Modèles réglables par variables d'environnement.
 */
function reglages(formule: Formule | undefined): { modele: string; quota: number } {
  if (formule === 'dossier') return { modele: process.env.MODELE_INTERVIEW_DOSSIER || 'claude-sonnet-5-6', quota: 80 };
  return { modele: process.env.MODELE_INTERVIEW_COACHING || 'claude-opus-5-6', quota: 250 };
}

// Limite d'usage par client (remise à zéro chaque jour et au redémarrage du serveur).
const compteurs = new Map<string, { jour: string; n: number }>();
function quotaDepasse(cle: string, quota: number): boolean {
  const jour = new Date().toISOString().slice(0, 10);
  const c = compteurs.get(cle);
  if (!c || c.jour !== jour) { compteurs.set(cle, { jour, n: 1 }); return false; }
  c.n += 1;
  return c.n > quota;
}

const MAX_TOURS_OUTILS = 8;
const MAX_MESSAGES_ENVOYES = 40;

/** Enregistre le projet en base (en ligne) : chaque message est gardé, même si le client part tout de suite. */
async function sauver(utilisateurId: string | null, projet: Projet) {
  if (!utilisateurId) return;
  const ligne = await une<{ id: string }>('SELECT id FROM projets WHERE utilisateur_id = ? ORDER BY cree_le LIMIT 1', [utilisateurId]);
  if (!ligne) return;
  await executer('UPDATE projets SET donnees = ?, nom = ? WHERE id = ? AND utilisateur_id = ?', [JSON.stringify(projet), String(projet.nom ?? '').slice(0, 255), ligne.id, utilisateurId]);
}

/** La conversation affichée, convertie en messages pour l'API (alternance utilisateur / coach). */
function historique(projet: Projet): Anthropic.Beta.BetaMessageParam[] {
  const msgs = lireInterview(projet).messages.slice(-MAX_MESSAGES_ENVOYES);
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of msgs) {
    const role = m.r === 'u' ? 'user' : 'assistant';
    const dernier = out[out.length - 1];
    if (dernier && dernier.role === role) dernier.content = `${dernier.content as string}\n\n${m.t}`;
    else out.push({ role, content: m.t });
  }
  if (out[0]?.role === 'assistant') out.unshift({ role: 'user', content: '(Suite de l’interview.)' });
  return out;
}

export async function POST(req: Request) {
  let utilisateurId: string | null = null;
  let nomInscription: string | undefined;
  let formule: Formule | undefined;
  if (!modeDemo) {
    const { utilisateur, acces, deja } = await utilisateurEtAcces();
    formule = deja?.formule;
    if (!utilisateur || !acces.ok) return Response.json({ erreur: 'Connecte-toi pour utiliser le coach.' }, { status: 401 });
    utilisateurId = utilisateur.id;
    nomInscription = `${utilisateur.prenom} ${utilisateur.nom}`.trim() || undefined;
  }
  let body: { projet?: unknown; message?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ erreur: 'Requête illisible.' }, { status: 400 });
  }
  if (!body.projet || typeof body.projet !== 'object') return Response.json({ erreur: 'Projet manquant.' }, { status: 400 });
  let projet = completerProjet(body.projet);
  const iv = lireInterview(projet);
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
  if (message) projet = { ...projet, interview: { ...iv, messages: [...iv.messages, { r: 'u' as const, t: message }].slice(-400) } };
  const msgs = lireInterview(projet).messages;
  if (msgs[msgs.length - 1]?.r !== 'u') return Response.json({ erreur: 'Aucun message à traiter.' }, { status: 400 });

  // Le message du client est enregistré avant même que le coach réponde.
  try {
    await sauver(utilisateurId, projet);
  } catch {
    return Response.json({ erreur: 'Enregistrement impossible, vérifie ta connexion.' }, { status: 503 });
  }
  const { modele, quota } = reglages(formule);
  if (quotaDepasse(utilisateurId ?? 'demo', quota)) {
    return Response.json({ erreur: 'Tu as beaucoup échangé avec le coach aujourd’hui. Tes réponses sont enregistrées : reprends demain.', projet }, { status: 429 });
  }

  let contexte: string;
  try {
    contexte = `Ta mémoire de l'interview :\n${memoirePourIA(projet, nomInscription)}\n\nChiffres actuels du moteur :\n${resumePourIA(projet)}`;
  } catch {
    return Response.json({ erreur: 'Le projet envoyé est incomplet.' }, { status: 400 });
  }

  // Réponse en flux : un espace est envoyé toutes les 8 s pour que le serveur web ne coupe pas
  // la connexion pendant que le coach réfléchit ; le JSON final arrive à la fin (le client ignore les espaces).
  const flux = new TransformStream<Uint8Array, Uint8Array>();
  const ecrivain = flux.writable.getWriter();
  const enc = new TextEncoder();
  const battement = setInterval(() => { void ecrivain.write(enc.encode(' ')).catch(() => {}); }, 8000);
  void (async () => {
    let fin: object;
    try {
      fin = await traiter(projet, utilisateurId, contexte, modele);
    } catch {
      fin = { projet, statut: 503, erreur: 'Coach indisponible. Ta réponse est enregistrée, réessaie dans un instant.' };
    }
    clearInterval(battement);
    try {
      await ecrivain.write(enc.encode(JSON.stringify(fin)));
      await ecrivain.close();
    } catch {
      /* client parti : tout est déjà enregistré */
    }
  })();
  return new Response(flux.readable, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
}

/** Échange avec le coach (boucle d'outils) ; renvoie le corps JSON final, avec un statut logique. */
async function traiter(projetDepart: Projet, utilisateurId: string | null, contexte: string, modele: string): Promise<object> {
  let projet = projetDepart;
  try {
    // Sans clé API, le constructeur lève une erreur : elle est traitée plus bas.
    const client = new Anthropic();
    const conversation = historique(projet);
    const textes: string[] = [];
    let widget: 'materiel' | undefined;
    for (let tour = 0; tour < MAX_TOURS_OUTILS; tour++) {
      const params = {
        model: modele,
        max_tokens: 8000,
        output_config: { effort: 'low' as const },
        system: [
          { type: 'text' as const, text: `${CONSIGNES_INTERVIEW}\n\n# Base de connaissances (repères provisoires)\n${CONNAISSANCES}`, cache_control: { type: 'ephemeral' as const } },
          { type: 'text' as const, text: contexte },
        ],
        tools: OUTILS as unknown as Anthropic.Beta.BetaTool[],
        messages: conversation,
      };
      let reponse: Anthropic.Beta.BetaMessage;
      try {
        // Repli automatique sur un autre modèle si le premier refuse la demande.
        reponse = await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
      } catch (e) {
        // Si ce modèle n'accepte pas le repli automatique, on refait l'appel sans.
        if (!(e instanceof Anthropic.BadRequestError) || !/fallback/i.test(e.message)) throw e;
        reponse = await client.beta.messages.create(params);
      }
      if (reponse.stop_reason === 'refusal') {
        textes.push('Je ne peux pas répondre à ça. Revenons à ton projet de glacier.');
        break;
      }
      for (const b of reponse.content) if (b.type === 'text' && b.text.trim()) textes.push(b.text.trim());
      const appels = reponse.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (reponse.stop_reason !== 'tool_use' || !appels.length) break;
      // Les blocs de la réponse sont renvoyés tels quels (réflexion comprise), suivis des résultats des outils.
      conversation.push({ role: 'assistant', content: reponse.content });
      const resultats: Anthropic.Beta.BetaToolResultBlockParam[] = [];
      for (const a of appels) {
        const r = executerOutil(projet, a.name, a.input);
        projet = r.projet;
        if (r.widget) widget = r.widget;
        resultats.push({ type: 'tool_result', tool_use_id: a.id, content: r.resultat, is_error: r.erreur || undefined });
      }
      conversation.push({ role: 'user', content: resultats });
    }
    const texte = textes.join('\n\n') || 'C’est noté. On continue ?';
    const apres = lireInterview(projet);
    projet = { ...projet, interview: { ...apres, messages: [...apres.messages, { r: 'c' as const, t: texte }].slice(-400) } };
    await sauver(utilisateurId, projet);
    return { projet, texte, widget, statut: 200 };
  } catch (e) {
    // Le message du client reste enregistré : il pourra relancer.
    const base = { projet: projetDepart };
    if (e instanceof Anthropic.AuthenticationError) return { ...base, statut: 503, erreur: 'Coach IA non configuré (clé API manquante ou invalide).' };
    if (e instanceof Anthropic.RateLimitError) return { ...base, statut: 429, erreur: 'Trop de demandes en même temps, réessaie dans une minute.' };
    if (e instanceof Anthropic.APIError) return { ...base, statut: 502, erreur: `Le coach ne répond pas (${e.status}). Ta réponse est enregistrée, réessaie.` };
    console.error('interview', e);
    return { ...base, statut: 503, erreur: 'Coach indisponible. Ta réponse est enregistrée, réessaie dans un instant.' };
  }
}
