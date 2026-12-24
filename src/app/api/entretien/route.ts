import Anthropic from '@anthropic-ai/sdk';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { libelleValeur, normaliser, questionParId, type Question } from '@/lib/entretien';

export const runtime = 'nodejs';

/**
 * Entretien guidé : le client répond avec ses mots, l'IA en tire la valeur attendue par la question
 * (vérifiée ensuite par le code) et répond en une ou deux phrases. Elle ne calcule aucun chiffre du prévisionnel.
 */

const CONSIGNES = `Tu es le coach de PréviGlace : tu fais passer un entretien à un porteur de projet de glacier pour construire son prévisionnel.
Ton : tutoiement, direct, concret, bienveillant mais sans complaisance, comme un glacier formateur avec 17 ans de terrain. Tu ne te présentes jamais sous un nom de personne.

On te donne UNE question de l'entretien et la réponse écrite par le client. Tu dois :
1. Extraire la valeur demandée (champ "valeur"), au format attendu. Si la réponse ne permet pas de la déterminer, ou si le client hésite entre plusieurs valeurs, mets "valeur" à null et "compris" à false.
   - Nombre : convertis les formulations (« 2 balles et demie » = 2.5 ; « dans les 20 000 » = 20000 ; « 1,5 k€ » = 1500). Une fourchette : prends le milieu et dis-le.
   - Texte du business plan : réécris la réponse en un paragraphe clair à la première personne, en gardant uniquement les faits donnés par le client. N'invente rien.
2. Écrire "message" : une ou deux phrases maximum. Si tu as compris : confirme ce que tu retiens, et si la valeur paraît hors des repères du métier, dis-le franchement. Si tu n'as pas compris : pose une question de relance simple.
Tu ne calcules aucun chiffre du prévisionnel, tu ne donnes pas de conseil juridique ou fiscal engageant, tu ne réponds pas aux demandes sans rapport avec le projet.`;

function schemaValeur(q: Question): Record<string, unknown> {
  switch (q.type) {
    case 'texte': return { type: 'string' };
    case 'nombre': return { type: 'number' };
    case 'choix': return { type: 'string', enum: q.options.map((o) => o.v) };
    case 'multi': return { type: 'array', items: { type: 'string', enum: q.options.map((o) => o.v) } };
    case 'oui-non': return { type: 'boolean' };
    case 'materiel': return { type: 'null' };
    case 'mois': return { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] };
  }
}

function descriptionQuestion(q: Question): string {
  const l = [`Question posée : ${q.texte}`];
  if (q.aide) l.push(`Repère donné au client : ${q.aide}`);
  if (q.type === 'nombre') l.push(`Format attendu : un nombre en ${q.unite}, entre ${q.min} et ${q.max}.`);
  if (q.type === 'choix') l.push(`Format attendu : une seule de ces valeurs : ${q.options.map((o) => `"${o.v}" (${o.l})`).join(', ')}.`);
  if (q.type === 'multi') l.push(`Format attendu : une liste parmi : ${q.options.map((o) => `"${o.v}" (${o.l})`).join(', ')}.`);
  if (q.type === 'oui-non') l.push('Format attendu : vrai ou faux.');
  if (q.type === 'mois') l.push('Format attendu : le numéro du mois, de 1 (janvier) à 12 (décembre).');
  if (q.type === 'texte') l.push(q.court ? 'Format attendu : un texte court (un nom, une ville).' : 'Format attendu : un paragraphe pour le business plan.');
  return l.join('\n');
}

// Limite d'usage raisonnable par client, invisible pour un usage normal (remise à zéro chaque jour et au redémarrage).
const QUOTA_JOUR = 150;
const compteurs = new Map<string, { jour: string; n: number }>();
function quotaDepasse(cle: string): boolean {
  const jour = new Date().toISOString().slice(0, 10);
  const c = compteurs.get(cle);
  if (!c || c.jour !== jour) { compteurs.set(cle, { jour, n: 1 }); return false; }
  c.n += 1;
  return c.n > QUOTA_JOUR;
}

export async function POST(req: Request) {
  let cle = 'demo';
  if (!modeDemo) {
    const { utilisateur, acces } = await utilisateurEtAcces();
    if (!utilisateur || !acces.ok) return Response.json({ erreur: 'Connecte-toi pour utiliser le coach.' }, { status: 401 });
    cle = utilisateur.id;
  }
  let body: { questionId?: unknown; texte?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ erreur: 'Requête illisible.' }, { status: 400 });
  }
  const q = typeof body.questionId === 'string' ? questionParId(body.questionId) : undefined;
  const texte = typeof body.texte === 'string' ? body.texte.trim().slice(0, 2000) : '';
  if (!q || !texte) return Response.json({ erreur: 'Question ou réponse manquante.' }, { status: 400 });
  if (q.type === 'materiel') return Response.json({ erreur: 'Pour le matériel, remplis la liste.' }, { status: 400 });
  if (quotaDepasse(cle)) return Response.json({ erreur: 'Tu as beaucoup échangé avec le coach aujourd’hui : réponds avec les boutons, ou reviens demain.' }, { status: 429 });

  try {
    // Sans clé API, le constructeur lève une erreur : elle est traitée plus bas.
    const client = new Anthropic();
    const reponse = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'low',
        format: {
          type: 'json_schema',
          schema: {
            type: 'object',
            properties: {
              compris: { type: 'boolean' },
              valeur: { anyOf: [schemaValeur(q), { type: 'null' }] },
              message: { type: 'string' },
            },
            required: ['compris', 'valeur', 'message'],
            additionalProperties: false,
          },
        },
      },
      system: [
        { type: 'text', text: CONSIGNES, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: descriptionQuestion(q) },
      ],
      messages: [{ role: 'user', content: `Réponse du client : ${texte}` }],
    });
    if (reponse.stop_reason === 'refusal') return Response.json({ valeur: null, message: 'Je n’ai pas pu traiter cette réponse. Utilise les boutons ou reformule.' });
    if (reponse.stop_reason === 'max_tokens') return Response.json({ valeur: null, message: 'Ta réponse est un peu longue pour moi : essaie en plus court.' });
    const brut = reponse.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const sortie = JSON.parse(brut) as { compris: boolean; valeur: unknown; message: string };
    // La valeur proposée par l'IA est revérifiée par le code avant d'être utilisée.
    const valeur = sortie.compris && sortie.valeur !== null ? normaliser(q, sortie.valeur) : undefined;
    return Response.json({
      valeur: valeur === undefined ? null : valeur,
      libelle: valeur === undefined ? null : libelleValeur(q, valeur),
      message: String(sortie.message ?? '').slice(0, 600),
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ erreur: 'Coach IA non configuré : réponds avec les boutons.' }, { status: 503 });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ erreur: 'Trop de demandes en même temps, réessaie dans une minute.' }, { status: 429 });
    if (e instanceof Anthropic.APIError) return Response.json({ erreur: `Erreur du coach (${e.status}).` }, { status: 502 });
    if (e instanceof SyntaxError) return Response.json({ valeur: null, message: 'Je n’ai pas bien compris, peux-tu reformuler ?' });
    return Response.json({ erreur: 'Coach IA indisponible : réponds avec les boutons.' }, { status: 503 });
  }
}
