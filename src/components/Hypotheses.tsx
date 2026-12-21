'use client';
import { CATALOGUE, MOIS_COURTS, MOIS_LONGS, type Projet, type TypeEquipement, type TypePointDeVente } from '@/engine';

type Maj = (fn: (p: Projet) => void) => void;

const num = (s: string) => {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};

function Nombre({ value, onChange, className, step, label }: { value: number; onChange: (v: number) => void; className?: string; step?: number; label?: string }) {
  return <input type="number" inputMode="decimal" className={className} value={Number.isFinite(value) ? value : 0} step={step ?? 'any'} aria-label={label} onChange={(e) => onChange(num(e.target.value))} />;
}

function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="f">{label}{children}</label>;
}

/** Une ligne de 12 valeurs mensuelles, en mois d'exercice. */
function LigneMois({ titre, valeurs, moisDebut, onChange }: { titre: string; valeurs: number[]; moisDebut: number; onChange: (i: number, v: number) => void }) {
  return (
    <tr>
      <td>{titre}</td>
      {valeurs.map((v, i) => (
        <td key={i}>
          <Nombre className="mini" value={v} label={`${titre} ${MOIS_COURTS[(moisDebut - 1 + i) % 12]}`} onChange={(x) => onChange(i, x)} />
        </td>
      ))}
    </tr>
  );
}

function EnteteMois({ moisDebut }: { moisDebut: number }) {
  return (
    <thead>
      <tr>
        <th />
        {Array.from({ length: 12 }, (_, i) => <th key={i}>{MOIS_COURTS[(moisDebut - 1 + i) % 12]}</th>)}
      </tr>
    </thead>
  );
}

const TYPES_PDV: Record<TypePointDeVente, string> = {
  boutique: 'Boutique',
  ambulant: 'Vente ambulante',
  marche: 'Marchés',
  stand: 'Stand grande surface / événement',
  prestation: 'Prestations privées',
  pro: 'Vente aux professionnels',
};

export function Hypotheses({ projet, maj }: { projet: Projet; maj: Maj }) {
  const md = projet.moisDebut;
  return (
    <div className="grid" style={{ gap: 20 }}>
      <div className="card">
        <h2>Ton projet</h2>
        <div className="grid g4">
          <Champ label="Nom du projet"><input value={projet.nom} onChange={(e) => maj((p) => { p.nom = e.target.value; })} /></Champ>
          <Champ label="Porteur de projet"><input value={projet.porteur} onChange={(e) => maj((p) => { p.porteur = e.target.value; })} /></Champ>
          <Champ label="Ville"><input value={projet.ville} onChange={(e) => maj((p) => { p.ville = e.target.value; })} /></Champ>
          <Champ label="Début de l’exercice">
            <select value={md} onChange={(e) => maj((p) => { p.moisDebut = +e.target.value; })}>
              {MOIS_LONGS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </Champ>
          <Champ label="Coût matière et emballages (% du CA HT)"><Nombre value={Math.round(projet.tauxMatiere * 1000) / 10} onChange={(v) => maj((p) => { p.tauxMatiere = v / 100; })} /></Champ>
          <Champ label="Croissance du CA année 2 (%)"><Nombre value={Math.round(projet.croissance[0] * 1000) / 10} onChange={(v) => maj((p) => { p.croissance[0] = v / 100; })} /></Champ>
          <Champ label="Croissance du CA année 3 (%)"><Nombre value={Math.round(projet.croissance[1] * 1000) / 10} onChange={(v) => maj((p) => { p.croissance[1] = v / 100; })} /></Champ>
          <Champ label="Hausse des charges par an (%)"><Nombre value={Math.round(projet.inflationCharges * 1000) / 10} onChange={(v) => maj((p) => { p.inflationCharges = v / 100; })} /></Champ>
        </div>
      </div>

      <div className="card">
        <div className="row"><h2>Où et quand tu vends</h2><span className="spacer" />
          <select aria-label="Type de point de vente à ajouter" defaultValue="" onChange={(e) => {
            const t = e.target.value as TypePointDeVente;
            if (!t) return;
            maj((p) => {
              p.pointsDeVente.push({ id: `${t}-${Date.now()}`, type: t, nom: TYPES_PDV[t], actif: true, joursPresence: Array(12).fill(0), ca: t === 'boutique' ? { kind: 'frequentation', clientsParJour: Array(12).fill(0), panierMoyenTTC: 6 } : { kind: 'parJour', caParJourTTC: 300 }, emplacement: {}, tauxTva: t === 'boutique' ? 0.07 : 0.055 });
            });
            e.target.value = '';
          }} style={{ width: 'auto' }}>
            <option value="">+ Ajouter un mode de vente</option>
            {Object.entries(TYPES_PDV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <p className="mut small">Le chiffre d’affaires et les coûts d’emplacement sont calculés à partir de ton calendrier de présence. Les montants de CA sont TTC, les coûts HT.</p>
        {projet.pointsDeVente.map((pdv, k) => (
          <div key={pdv.id} className="card" style={{ marginTop: 12, opacity: pdv.actif ? 1 : 0.6 }}>
            <div className="row">
              <label className="row" style={{ gap: 6 }}><input type="checkbox" style={{ width: 'auto' }} checked={pdv.actif} onChange={(e) => maj((p) => { p.pointsDeVente[k].actif = e.target.checked; })} /> Actif</label>
              <input value={pdv.nom} aria-label="Nom du point de vente" style={{ maxWidth: 320, fontWeight: 700 }} onChange={(e) => maj((p) => { p.pointsDeVente[k].nom = e.target.value; })} />
              <span className="tag">{TYPES_PDV[pdv.type]}</span>
              <span className="spacer" />
              <button className="btn sec sm" type="button" onClick={() => maj((p) => { p.pointsDeVente.splice(k, 1); })}>Supprimer</button>
            </div>
            <div className="grid g4" style={{ marginTop: 12 }}>
              {pdv.ca.kind === 'frequentation' ? (
                <Champ label="Panier moyen TTC (€)"><Nombre value={pdv.ca.panierMoyenTTC} onChange={(v) => maj((p) => { const c = p.pointsDeVente[k].ca; if (c.kind === 'frequentation') c.panierMoyenTTC = v; })} /></Champ>
              ) : (
                <Champ label="CA TTC par jour de présence (€)"><Nombre value={pdv.ca.caParJourTTC} onChange={(v) => maj((p) => { const c = p.pointsDeVente[k].ca; if (c.kind === 'parJour') c.caParJourTTC = v; })} /></Champ>
              )}
              <Champ label="Loyer ou forfait fixe HT par mois (€)"><Nombre value={pdv.emplacement.fixeMensuel ?? 0} onChange={(v) => maj((p) => { p.pointsDeVente[k].emplacement.fixeMensuel = v; })} /></Champ>
              <Champ label="Droit de place ou redevance HT par jour (€)"><Nombre value={pdv.emplacement.parJour ?? 0} onChange={(v) => maj((p) => { p.pointsDeVente[k].emplacement.parJour = v; })} /></Champ>
              <Champ label="Redevance en % du CA"><Nombre value={Math.round((pdv.emplacement.pctCA ?? 0) * 1000) / 10} onChange={(v) => maj((p) => { p.pointsDeVente[k].emplacement.pctCA = v / 100; })} /></Champ>
              <Champ label="Frais par jour de présence HT (€)"><Nombre value={pdv.fraisParJour ?? 0} onChange={(v) => maj((p) => { p.pointsDeVente[k].fraisParJour = v; })} /></Champ>
              <Champ label="TVA moyenne sur les ventes (%)"><Nombre value={Math.round(pdv.tauxTva * 1000) / 10} onChange={(v) => maj((p) => { p.pointsDeVente[k].tauxTva = v / 100; })} /></Champ>
            </div>
            <div className="scroll" style={{ marginTop: 12 }}>
              <table className="t">
                <EnteteMois moisDebut={md} />
                <tbody>
                  <LigneMois titre="Jours de présence" valeurs={pdv.joursPresence} moisDebut={md} onChange={(i, v) => maj((p) => { p.pointsDeVente[k].joursPresence[i] = v; })} />
                  {pdv.ca.kind === 'frequentation' && (
                    <LigneMois titre="Clients par jour" valeurs={pdv.ca.clientsParJour} moisDebut={md} onChange={(i, v) => maj((p) => { const c = p.pointsDeVente[k].ca; if (c.kind === 'frequentation') c.clientsParJour[i] = v; })} />
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="row"><h2>Investissements</h2><span className="spacer" />
          <button className="btn sec sm" type="button" onClick={() => maj((p) => { p.investissements.push({ id: `inv-${Date.now()}`, libelle: 'Nouvel investissement', montant: 0, dureeAmortAns: 5 }); })}>+ Ajouter</button>
        </div>
        <p className="mut small">Pour chaque machine, indique son état et qui assure le SAV : l’outil contrôle le prix, la capacité et le risque de panne.</p>
        <div className="scroll">
          <table className="t">
            <thead><tr><th>Libellé</th><th>Montant HT</th><th>Amort. (ans)</th><th>Équipement</th><th>État</th><th>Portions/h</th><th>SAV</th><th>Contrat/an</th><th /></tr></thead>
            <tbody>
              {projet.investissements.map((inv, k) => (
                <tr key={inv.id}>
                  <td><input value={inv.libelle} aria-label="Libellé" onChange={(e) => maj((p) => { p.investissements[k].libelle = e.target.value; })} /></td>
                  <td><Nombre className="mini" value={inv.montant} label="Montant" onChange={(v) => maj((p) => { p.investissements[k].montant = v; })} /></td>
                  <td><Nombre className="mini" value={inv.dureeAmortAns} label="Durée" onChange={(v) => maj((p) => { p.investissements[k].dureeAmortAns = Math.max(1, v); })} /></td>
                  <td>
                    <select aria-label="Type d’équipement" value={inv.equipement?.type ?? ''} onChange={(e) => maj((p) => {
                      const t = e.target.value as TypeEquipement | '';
                      p.investissements[k].equipement = t ? { ...(p.investissements[k].equipement ?? { etat: 'neuf', sav: 'inconnu' }), type: t } : undefined;
                    })}>
                      <option value="">—</option>
                      {Object.entries(CATALOGUE).map(([k2, c]) => <option key={k2} value={k2}>{c.libelle}</option>)}
                    </select>
                  </td>
                  {inv.equipement ? (
                    <>
                      <td>
                        <select aria-label="État" value={inv.equipement.etat} onChange={(e) => maj((p) => { p.investissements[k].equipement!.etat = e.target.value as 'neuf' | 'occasion'; })}>
                          <option value="neuf">Neuf</option><option value="occasion">Occasion</option>
                        </select>
                        {inv.equipement.etat === 'occasion' && (
                          <label className="small row" style={{ gap: 4 }}><input type="checkbox" style={{ width: 'auto' }} checked={!!inv.equipement.revisionFaite} onChange={(e) => maj((p) => { p.investissements[k].equipement!.revisionFaite = e.target.checked; })} />révisée</label>
                        )}
                      </td>
                      <td>{inv.equipement.type === 'machine-italienne' ? <Nombre className="mini" value={inv.equipement.capaciteParHeure ?? 0} label="Capacité" onChange={(v) => maj((p) => { p.investissements[k].equipement!.capaciteParHeure = v; })} /> : '—'}</td>
                      <td>
                        <select aria-label="SAV" value={inv.equipement.sav} onChange={(e) => maj((p) => { p.investissements[k].equipement!.sav = e.target.value as 'identifie' | 'inconnu'; })}>
                          <option value="identifie">Identifié</option><option value="inconnu">Je ne sais pas</option>
                        </select>
                      </td>
                      <td><Nombre className="mini" value={inv.equipement.contratEntretienAnnuel ?? 0} label="Contrat d’entretien" onChange={(v) => maj((p) => { p.investissements[k].equipement!.contratEntretienAnnuel = v; })} /></td>
                    </>
                  ) : (<><td /><td /><td /><td /></>)}
                  <td><button className="btn sec sm" type="button" aria-label="Supprimer" onClick={() => maj((p) => { p.investissements.splice(k, 1); })}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 style={{ marginTop: 16 }}>Autres besoins de départ</h3>
        <div className="grid g4">
          {projet.autresBesoins.map((b, k) => (
            <Champ key={b.nature + k} label={`${b.libelle} (€)`}><Nombre value={b.montant} onChange={(v) => maj((p) => { p.autresBesoins[k].montant = v; })} /></Champ>
          ))}
        </div>
      </div>

      <div className="card">
        <h2>Financement</h2>
        <div className="grid g4">
          <Champ label="Apport personnel (€)"><Nombre value={projet.financement.apport} onChange={(v) => maj((p) => { p.financement.apport = v; })} /></Champ>
          <Champ label="Subventions (€)"><Nombre value={projet.financement.subventions} onChange={(v) => maj((p) => { p.financement.subventions = v; })} /></Champ>
        </div>
        <div className="scroll" style={{ marginTop: 12 }}>
          <table className="t">
            <thead><tr><th>Prêt</th><th>Montant</th><th>Taux (%)</th><th>Durée (mois)</th><th>Différé (mois)</th></tr></thead>
            <tbody>
              {projet.financement.prets.map((pr, k) => (
                <tr key={k}>
                  <td><input value={pr.libelle} aria-label="Libellé du prêt" onChange={(e) => maj((p) => { p.financement.prets[k].libelle = e.target.value; })} /></td>
                  <td>
                    {pr.montant === null ? <span className="mut small">calculé pour boucler le plan</span> : <Nombre className="mini" value={pr.montant} label="Montant" onChange={(v) => maj((p) => { p.financement.prets[k].montant = v; })} />}
                  </td>
                  <td><Nombre className="mini" value={Math.round(pr.tauxAnnuel * 10000) / 100} label="Taux" onChange={(v) => maj((p) => { p.financement.prets[k].tauxAnnuel = v / 100; })} /></td>
                  <td><Nombre className="mini" value={pr.dureeMois} label="Durée" onChange={(v) => maj((p) => { p.financement.prets[k].dureeMois = Math.max(1, Math.round(v)); })} /></td>
                  <td><Nombre className="mini" value={pr.differeMois ?? 0} label="Différé" onChange={(v) => maj((p) => { p.financement.prets[k].differeMois = Math.max(0, Math.round(v)); })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Charges et personnel</h2>
        <div className="grid g4">
          <Champ label="Ta rémunération, charges comprises (€/mois)"><Nombre value={projet.personnel.remunerationDirigeant} onChange={(v) => maj((p) => { p.personnel.remunerationDirigeant = v; })} /></Champ>
          <Champ label="Coût d’un salarié temps plein, charges comprises (€/mois)"><Nombre value={projet.personnel.coutMensuelEtp} onChange={(v) => maj((p) => { p.personnel.coutMensuelEtp = v; })} /></Champ>
        </div>
        <div className="scroll" style={{ marginTop: 12 }}>
          <table className="t">
            <EnteteMois moisDebut={md} />
            <tbody>
              <LigneMois titre="Salariés (équivalents temps plein)" valeurs={projet.personnel.etp} moisDebut={md} onChange={(i, v) => maj((p) => { p.personnel.etp[i] = v; })} />
              {projet.chargesFixes.map((c, k) => (
                <LigneMois key={k} titre={`${c.libelle} (€ HT)`} valeurs={c.mensuel} moisDebut={md} onChange={(i, v) => maj((p) => { p.chargesFixes[k].mensuel[i] = v; })} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
