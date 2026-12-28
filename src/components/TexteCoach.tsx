import { Fragment } from 'react';

/** Gras **…** et italique *…* dans une ligne. */
function enLigne(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') && x.endsWith('**') && x.length > 4 ? <b key={i}>{x.slice(2, -2)}</b> : x.replace(/(^|\s)\*([^*\s][^*]*)\*/g, '$1$2')));
}

/**
 * Mise en forme des réponses du coach (titres ##, gras **, listes), sans afficher les symboles bruts.
 * Même rendu dans l'interview et dans « Poser une question ».
 */
export function TexteCoach({ texte }: { texte: string }) {
  const lignes = texte.replace(/\r/g, '').split('\n');
  return (
    <>
      {lignes.map((l, i) => {
        const fin = i < lignes.length - 1 ? '\n' : '';
        const titre = /^\s*#{1,6}\s+(.*)$/.exec(l);
        if (titre) return <Fragment key={i}><b>{enLigne(titre[1].replace(/\*\*/g, ''))}</b>{fin}</Fragment>;
        const puce = /^\s*[-*•]\s+(.*)$/.exec(l);
        if (puce) return <Fragment key={i}>{'• '}{enLigne(puce[1])}{fin}</Fragment>;
        if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) return <Fragment key={i}>{fin}</Fragment>;
        return <Fragment key={i}>{enLigne(l)}{fin}</Fragment>;
      })}
    </>
  );
}
