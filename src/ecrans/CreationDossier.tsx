import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Navigation } from '../application/navigation';
import { codesConnus, creerNouveauDossier, listerDossiers, projetsConnus } from '../dossiers/depot';
import { ErreurDossier, normaliserCode, type CodeErreurDossier } from '../dossiers/modele';
import type { SaisieDossier } from '../dossiers/modele';
import { useLangue } from '../langue/LangueContexte';
import { enregistrerCodeVerificateur, lireCodeVerificateur } from '../stockage/reglages';
import { useStockage } from '../stockage/StockageContexte';
import { EnTete } from './EnTete';
import { IconeSuivant } from './icones';

const messages: Record<CodeErreurDossier | 'enregistrement', string> = {
  'champ-manquant': 'Remplissez tous les champs obligatoires.',
  'texte-trop-long': 'Un champ est trop long.',
  'suffixe-revision': 'Saisissez le numéro du schéma sans suffixe de révision.',
  'salaries-identiques': 'Choisissez deux salariés distincts pour le panneau et la porte.',
  enregistrement: 'Création impossible. Votre saisie est conservée.',
};

const saisieVide: SaisieDossier = {
  projet: '',
  installation: '',
  schema: '',
  realisation: 'complet',
  realisePar: '',
  porte: '',
  verificateur: '',
};

export function CreationDossier(props: { navigation: Navigation }) {
  const { t } = useLangue();
  const stockage = useStockage();
  const { aller, remplacer } = props.navigation;
  const [saisie, setSaisie] = useState<SaisieDossier>(saisieVide);
  const [projets, setProjets] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [erreur, setErreur] = useState<keyof typeof messages>();
  const [existant, setExistant] = useState<string>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);
  const id = useRef(crypto.randomUUID());

  useEffect(() => {
    void Promise.all([listerDossiers(stockage), lireCodeVerificateur(stockage)]).then(
      ([dossiers, verificateur]) => {
        setProjets(projetsConnus(dossiers));
        setCodes(codesConnus(dossiers));
        setSaisie(actuelle => ({
          ...actuelle,
          verificateur: actuelle.verificateur || verificateur,
        }));
      },
    );
  }, [stockage]);

  function changer(champ: keyof SaisieDossier, valeur: string) {
    setSaisie(actuelle => ({ ...actuelle, [champ]: valeur }));
    setErreur(undefined);
    setExistant(undefined);
  }

  async function creer(evenement: FormEvent) {
    evenement.preventDefault();
    if (verrou.current) return;
    verrou.current = true;
    setOccupe(true);
    try {
      const resultat = await creerNouveauDossier(stockage, saisie, {
        id: id.current,
        le: new Date().toISOString(),
      });
      if (resultat.etat === 'existant') {
        setExistant(resultat.dossier.id);
        return;
      }
      await enregistrerCodeVerificateur(stockage, normaliserCode(saisie.verificateur));
      remplacer({ nom: 'dossier', id: resultat.dossier.id });
    } catch (probleme) {
      setErreur(probleme instanceof ErreurDossier ? probleme.code : 'enregistrement');
    } finally {
      verrou.current = false;
      setOccupe(false);
    }
  }

  const separe = saisie.realisation === 'separe';
  const autresCodes = codes.filter(code => code !== normaliserCode(saisie.realisePar));

  return (
    <>
      <EnTete
        titre={t('Nouvelle vérification')}
        retour={{ libelle: t('Mes vérifications'), action: props.navigation.retour }}
      />
      <main className="contenu">
        <form className="carte formulaire" onSubmit={creer} noValidate>
          {erreur && <p className="message erreur" role="alert">{t(messages[erreur])}</p>}
          {existant && (
            <div className="message erreur" role="alert">
              <p>{t('Un dossier porte déjà ce numéro de schéma.')}</p>
              <button
                type="button"
                className="secondaire"
                onClick={() => aller({ nom: 'dossier', id: existant })}
              >
                {t('Reprendre ce dossier')}
              </button>
            </div>
          )}
          <fieldset disabled={occupe}>
            <label className="champ">
              <span>{t('Projet')}</span>
              <input
                list="projets-connus"
                required
                maxLength={160}
                placeholder={t('Choisir ou saisir un projet')}
                value={saisie.projet}
                onChange={e => changer('projet', e.target.value)}
              />
              <datalist id="projets-connus">
                {projets.map(projet => <option key={projet} value={projet} />)}
              </datalist>
            </label>

            <label className="champ">
              <span>{t('Installation')}</span>
              <input
                required
                maxLength={240}
                placeholder={t('Ex. Station 1')}
                value={saisie.installation}
                onChange={e => changer('installation', e.target.value)}
              />
            </label>

            <label className="champ">
              <span>{t('Numéro du schéma')}</span>
              <input
                required
                maxLength={240}
                placeholder="Ex. ES26-001A"
                autoCapitalize="characters"
                spellCheck={false}
                value={saisie.schema}
                onChange={e => changer('schema', e.target.value)}
              />
              <small>{t('Sans suffixe de révision.')}</small>
            </label>

            <label className="champ">
              <span>{t('Réalisation du tableau')}</span>
              <select
                value={saisie.realisation}
                onChange={e => changer('realisation', e.target.value)}
              >
                <option value="complet">{t('Tableau complet')}</option>
                <option value="separe">{t('Panneau et porte séparés')}</option>
              </select>
            </label>

            <ChampCode
              libelle={separe ? t('Câblage du panneau') : t('Réalisé par')}
              liste="codes-salaries"
              valeur={saisie.realisePar}
              changer={valeur => changer('realisePar', valeur)}
            />
            {separe && (
              <ChampCode
                libelle={t('Câblage de la porte')}
                liste="codes-porte"
                valeur={saisie.porte}
                changer={valeur => changer('porte', valeur)}
              />
            )}
            <datalist id="codes-salaries">
              {codes.map(code => <option key={code} value={code} />)}
            </datalist>
            <datalist id="codes-porte">
              {autresCodes.map(code => <option key={code} value={code} />)}
            </datalist>
            <p className="aide">{t('Utilisez un code ou des initiales, pas le nom complet.')}</p>

            <ChampCode
              libelle={t('Vérificateur (votre code)')}
              valeur={saisie.verificateur}
              changer={valeur => changer('verificateur', valeur)}
            />

            <button type="submit" className="principal grand">
              {t('Créer et commencer')}
              <IconeSuivant />
            </button>
          </fieldset>
        </form>
      </main>
    </>
  );
}

function ChampCode(props: {
  libelle: string;
  liste?: string;
  valeur: string;
  changer: (valeur: string) => void;
}) {
  const { t } = useLangue();
  return (
    <label className="champ">
      <span>{props.libelle}</span>
      <input
        required
        maxLength={40}
        list={props.liste}
        placeholder={t('Code, ex. TB-03')}
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        value={props.valeur}
        onChange={e => props.changer(e.target.value)}
      />
    </label>
  );
}
