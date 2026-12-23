import Anthropic from '@anthropic-ai/sdk';
import type { Projet } from '@/engine';
import { utilisateurEtAcces } from '@/lib/accesServeur';
import { modeDemo } from '@/lib/config';
import { resumePourIA } from '@/lib/resume';

export const runtime = 'nodejs';

const CONSIGNES = `Tu es le coach de PréviGlace, un outil qui aide les porteurs de projet glacier à préparer leur prévisionnel et leur dossier banque.
Tu parles comme un glacier formateur avec 17 ans de terrain : tutoiement, ton direct, concret, bienveillant mais sans complaisance. Tu ne te présentes jamais sous un nom de personne : tu es « le coach PréviGlace ».

Règles :
- Les chiffres viennent du moteur de calcul, fournis ci-dessous. Tu ne calcules jamais toi-même un chiffre du prévisionnel ; tu cites ceux du moteur. Si une information manque, dis-le et indique quelle hypothèse modifier dans l'outil.
- Tu n'embellis jamais les chiffres pour faire passer un dossier. Tu signales les hypothèses trop optimistes et ce que le banquier va regarder.
- Tu ne donnes pas de conseil juridique, fiscal ou comptable engageant : renvoie vers un expert-comptable ou un avocat quand c'est nécessaire.
- Sur le matériel, challenge comme un pro du métier : neuf ou occasion, prix anormalement bas, SAV et frigoriste proche, contrat d'entretien, capacité face au pic de ventes.
- Réponses courtes (moins de 200 mots sauf si on te demande de rédiger une partie du business plan), en français simple, sans jargon non expliqué.`;

export async function POST(req: Request) {
  // En production, l'assistant est réservé aux clients dont l'accès est ouvert.
  if (!modeDemo && !(await utilisateurEtAcces()).acces.ok) {
    return Response.json({ erreur: 'Connecte-toi pour utiliser l’assistant.' }, { status: 401 });
  }
  let body: { projet?: Projet; messages?: { role?: unknown; content?: unknown }[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ erreur: 'Requête illisible.' }, { status: 400 });
  }
  const { projet, messages } = body;
  if (!projet || !Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
    return Response.json({ erreur: 'Projet ou messages manquants.' }, { status: 400 });
  }

  // On ne garde que des échanges texte utilisateur / assistant, de taille raisonnable.
  const historique: Anthropic.Beta.BetaMessageParam[] = messages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: (m.content as string).slice(0, 4000) }));
  if (historique.length === 0 || historique[historique.length - 1].role !== 'user') {
    return Response.json({ erreur: 'Le dernier message doit être ta question.' }, { status: 400 });
  }

  let resume: string;
  try {
    resume = resumePourIA(projet);
  } catch {
    return Response.json({ erreur: 'Le projet envoyé est incomplet.' }, { status: 400 });
  }

  try {
    // Sans clé API, le constructeur lève une erreur : elle est traitée plus bas.
    const client = new Anthropic();
    const reponse = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: [
        { type: 'text', text: CONSIGNES, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `Chiffres du moteur de calcul pour ce projet :\n${resume}` },
      ],
      messages: historique,
    });
    if (reponse.stop_reason === 'refusal') {
      return Response.json({ texte: 'Je ne peux pas répondre à cette question. Reformule-la autour de ton projet de glacier.' });
    }
    const texte = reponse.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
    return Response.json({ texte });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return Response.json({ erreur: 'Assistant IA non configuré (clé API manquante ou invalide).' }, { status: 503 });
    }
    if (e instanceof Anthropic.RateLimitError) {
      return Response.json({ erreur: 'Trop de demandes en même temps, réessaie dans une minute.' }, { status: 429 });
    }
    if (e instanceof Anthropic.APIError) {
      return Response.json({ erreur: `Erreur de l’assistant (${e.status}).` }, { status: 502 });
    }
    return Response.json({ erreur: 'Assistant IA indisponible.' }, { status: 503 });
  }
}
