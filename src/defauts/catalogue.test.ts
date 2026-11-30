import { describe, expect, it } from 'vitest';
import { niveauxGravite } from '../notation/notation';
import { conseilGravite, exemplesGravite, graviteConseillee, typesDefaut } from './catalogue';
import { constaterDefaut } from './journal';

describe('gravité conseillée selon le type', () => {
  it('chaque type a un conseil ou une absence de conseil explicite', () => {
    expect(Object.keys(graviteConseillee).sort()).toEqual([...typesDefaut].sort());
    for (const type of typesDefaut) {
      const conseil = graviteConseillee[type];
      expect(conseil === null || niveauxGravite.includes(conseil)).toBe(true);
    }
  });

  it('pas de conseil pour « Autre défaut » ni pour un type inconnu', () => {
    expect(conseilGravite('Autre défaut')).toBeUndefined();
    expect(conseilGravite('Type inventé')).toBeUndefined();
    expect(conseilGravite('Liaison PE manquante')).toBe('Critique');
    expect(conseilGravite('Défaut documentaire')).toBe('Mineur');
  });

  it('un exemple par niveau de gravité', () => {
    expect(Object.keys(exemplesGravite).sort()).toEqual([...niveauxGravite].sort());
  });

  it('le conseil ne modifie jamais la gravité enregistrée', () => {
    const journal = constaterDefaut([], 'd1', {
      description: 'Liaison PE absente (fictif)',
      severity: 'Mineur',
      defectType: 'Liaison PE manquante',
    }, { realisation: 'complet', realisePar: 'TB-01' },
    { id: 'e1', le: '2026-11-30T08:00:00.000Z', auteur: 'VF-01' });
    expect(conseilGravite('Liaison PE manquante')).toBe('Critique');
    expect(journal[0]!.fiche.severity).toBe('Mineur');
  });
});
