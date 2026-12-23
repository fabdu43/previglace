import { Cadre } from '@/components/Cadre';

export const metadata = { title: 'Vérifie ton e-mail · PréviGlace' };

export default function Page() {
  return (
    <Cadre titre="Vérifie ta boîte mail">
      <p>On vient de t’envoyer un e-mail. Clique sur le lien qu’il contient pour confirmer ton adresse : tu arriveras directement sur le paiement.</p>
      <p className="mut small">Rien reçu après quelques minutes ? Regarde dans les courriers indésirables.</p>
    </Cadre>
  );
}
