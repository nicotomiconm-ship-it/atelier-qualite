import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { ajouterResultat } from '../controle/resultats';
import { constaterDefaut, correctionActive, declarerCorrection } from '../defauts/journal';
import { validerCorrection } from '../defauts/journal';
import { creerDossier, type Dossier } from '../dossiers/modele';
import { construireRapport, nomFichierRapport } from './contenu';
import { cellule, csvDefauts } from './csv';
import { classeurRapport, nomColonne, nomOnglet, texteXml } from './excel';

const LE = '2026-11-29T08:00:00.000Z';
const ctx = (n: number) => ({
  id: 'e' + n,
  le: new Date(Date.UTC(2026, 10, 29, 9, n)).toISOString(),
  auteur: 'VF-01',
});
const identite = (t: string) => t;
const date = (iso: string) => iso.slice(0, 16).replace('T', ' ');

function dossierFictif(): Dossier {
  const dossier = creerDossier({
    projet: 'PROJET-FICTIF',
    installation: 'Station fictive 1',
    schema: 'ES26-001A',
    realisation: 'complet',
    realisePar: 'TB-01',
    porte: '',
    verificateur: 'VF-01',
  }, { id: 'd1', le: LE });
  let resultats = ajouterResultat([], 'atelier-tightening', { resultat: 'conforming' }, ctx(1));
  resultats = ajouterResultat(resultats, 'atelier-continuity', {
    resultat: 'unverified',
    justification: 'Liaison X4:3 inaccessible',
  }, ctx(2));
  let defauts = constaterDefaut([], 'f1', {
    description: '=SOMME(A1) ; texte "piégé"',
    severity: 'Critique',
    pointId: 'atelier-apparatus',
    photo: 'p1',
  }, dossier, ctx(3));
  defauts = constaterDefaut(defauts, 'f2', { description: 'Embout absent', severity: 'Mineur' },
    dossier, ctx(4));
  defauts = declarerCorrection(defauts, 'f2', { description: 'Embout posé' }, ctx(5));
  defauts = validerCorrection(defauts, 'f2', {
    correctionId: correctionActive(defauts, 'f2')!.id,
    resultat: 'accepted',
    description: 'OK',
  }, ctx(6));
  return { ...dossier, resultats, defauts };
}

describe('contenu du rapport', () => {
  it('rassemble contrôles, défauts, totaux et état du bilan', () => {
    const rapport = construireRapport(dossierFictif(), '2026-11-29T10:00:00.000Z');
    expect(rapport.controles.map(c => [c.titre, c.resultat])).toEqual([
      ['Vérification du matériel', 'À faire'],
      ['Serrage des raccordements', 'Conforme'],
      ['Sections des câbles', 'À faire'],
      ['Continuité globale du câblage', 'Non vérifié'],
    ]);
    expect(rapport.defauts.map(d => [d.numero, d.gravite, d.bloquant, d.suivi])).toEqual([
      [1, 'Critique', true, 'À corriger'],
      [2, 'Mineur', false, 'Résolu'],
    ]);
    expect(rapport.defauts[0]!.photos).toEqual([{ photo: 'p1', etape: 'initial' }]);
    expect(rapport.totaux).toMatchObject({ sheets: 2, technicalErrors: 2, open: 1 });
    expect(rapport.bilanTermine).toBe(false);
    expect(rapport.bilan.withReservations).toBe(true);
    expect(rapport.libelleStatut).toBe('En cours');
    expect(nomFichierRapport(rapport, '.xlsx')).toBe('rapport_ES26-001A_2026-11-29.xlsx');
  });

  it('donne le profil provisoire, les éléments, les bloquants et la remise en conformité', () => {
    const rapport = construireRapport(dossierFictif(), '2026-11-29T10:00:00.000Z');
    expect(rapport.qualite.premier).toMatchObject({
      etat: 'provisoire',
      profil: {
        Critique: { defauts: 1, erreurs: 1 },
        Majeur: { defauts: 0, erreurs: 0 },
        Modéré: { defauts: 0, erreurs: 0 },
        Mineur: { defauts: 1, erreurs: 1 },
      },
      defauts: 2,
      erreurs: 2,
      elements: 2,
      bloquants: 1,
      trouvesApres: 0,
    });
    expect(Object.keys(rapport.qualite.premier)).not.toContain('note');
    expect(rapport.qualite.conformite).toMatchObject({
      resolus: 1,
      ouverts: 1,
      bloquantsOuverts: 1,
      delaiMoyen: 2 * 60_000,
    });
    expect(rapport.pointsCorriges).toEqual([]);
  });

  it('fige le profil au premier bilan et compte les défauts trouvés après', () => {
    const dossier = dossierFictif();
    const fin = {
      id: 'b1', session: 'b1', version: 1, type: 'fin' as const,
      le: ctx(7).le, auteur: 'VF-01', motif: '',
    };
    const defauts = constaterDefaut(dossier.defauts, 'f3', {
      description: 'Défaut vu après la reprise',
      severity: 'Majeur',
    }, dossier, ctx(8));
    const rapport = construireRapport({ ...dossier, defauts, bilans: [fin] }, LE);
    expect(rapport.qualite.premier).toMatchObject({
      etat: 'fige',
      defauts: 2,
      trouvesApres: 1,
    });
    expect(rapport.qualite.premier.profil.Majeur).toEqual({ defauts: 0, erreurs: 0 });
    expect(rapport.qualite.conformite.ouverts).toBe(2);
  });
});

describe('CSV', () => {
  it('neutralise les formules et protège séparateurs et guillemets', () => {
    expect(cellule('=SOMME(A1)')).toBe("'=SOMME(A1)");
    expect(cellule('a;b')).toBe('"a;b"');
    expect(cellule('dit "oui"')).toBe('"dit ""oui"""');
    expect(cellule(12)).toBe('12');
    expect(cellule(-3)).toBe('-3');
  });

  it('écrit une ligne par fiche, avec marque UTF-8 et séparateur ;', () => {
    const csv = csvDefauts([construireRapport(dossierFictif(), LE)], identite, date);
    expect(csv.startsWith('\uFEFFProjet;Installation;Schéma')).toBe(true);
    const lignes = csv.trim().split('\r\n');
    expect(lignes).toHaveLength(3);
    expect(lignes[1]).toContain('"\'=SOMME(A1) ; texte ""piégé"""');
    expect(lignes[2]).toContain('Embout absent');
    expect(lignes[2]).toContain('Résolu');
  });
});

describe('Excel', () => {
  it('nomme colonnes et onglets comme Excel l’exige', () => {
    expect([0, 25, 26, 27, 701].map(nomColonne)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ']);
    expect(nomOnglet('Défauts : bilan/2026 [x]')).toBe('Défauts   bilan 2026  x');
    expect(texteXml('a<b & "c"\u0001')).toBe('a&lt;b &amp; &quot;c&quot;');
  });

  it('fabrique un classeur valide à trois onglets', () => {
    const octets = classeurRapport(construireRapport(dossierFictif(), LE), identite, date);
    const fichiers = unzipSync(octets);
    expect(Object.keys(fichiers).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/workbook.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
      'xl/worksheets/sheet3.xml',
    ]);
    const classeur = strFromU8(fichiers['xl/workbook.xml']!);
    expect(classeur).toContain('name="Synthèse"');
    expect(classeur).toContain('name="Défauts"');
    const synthese = strFromU8(fichiers['xl/worksheets/sheet1.xml']!);
    expect(synthese).toContain('À l’arrivée (premier contrôle)');
    expect(synthese).toContain('Provisoire, avant la fin de la vérification');
    // Ligne 10 : Critique, 1 défaut, 1 erreur comptée.
    expect(synthese).toContain('Critique</t></is></c><c r="B10"><v>1</v></c><c r="C10"><v>1</v>');
    expect(synthese).toContain('Délai moyen de correction');
    expect(synthese).not.toContain('Note');
    expect(synthese).not.toContain('Fiches de non-conformité');
    const defauts = strFromU8(fichiers['xl/worksheets/sheet3.xml']!);
    expect(defauts).toContain('=SOMME(A1) ; texte &quot;piégé&quot;');
    expect(defauts).toContain('<c r="O2"><v>1</v></c>');
  });
});
