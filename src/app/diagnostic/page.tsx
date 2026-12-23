import { CartesFormules } from '@/components/Formules';
import { modeDemo } from '@/lib/config';
import { Questionnaire } from './Questionnaire';

export const metadata = {
  title: 'Diagnostic gratuit de ton projet de glacier · PréviGlace',
  description: 'Réponds à quelques questions et découvre les points que ton banquier va te reprocher.',
};

export default function Page() {
  return (
    <Questionnaire>
      <CartesFormules lien={(f) => (modeDemo ? '/app' : `/inscription?formule=${f}`)} remiseMateriel={process.env.TEXTE_REMISE_MATERIEL || undefined} />
    </Questionnaire>
  );
}
