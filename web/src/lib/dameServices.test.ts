import { describe, expect, it } from 'vitest';
import { DAME_CATEGORIES, DAME_SERVICES, filterDameServices } from './dameServices';

describe('dameServices', () => {
  it('include tutti i 121 servizi con ID univoci, categorie valide e URL HTTPS', () => {
    expect(DAME_SERVICES.length).toBe(121);
    const ids = new Set(DAME_SERVICES.map((s) => s.id));
    expect(ids.size).toBe(DAME_SERVICES.length);

    const validCats = new Set(DAME_CATEGORIES.map((c) => c.id));
    for (const s of DAME_SERVICES) {
      expect(validCats.has(s.category), s.id).toBe(true);
      expect(s.url, s.id).toMatch(/^https:\/\//);
      expect(s.titleIt.trim().length, s.id).toBeGreaterThan(3);
      expect(s.titleEn.trim().length, s.id).toBeGreaterThan(3);
    }
  });

  it('trova i servizi giusti usando parole quotidiane e sinonimi', () => {
    const sofa = filterDameServices({ query: 'buttare un divano' });
    expect(sofa.some((s) => s.id === 'extra-veritas-ingombranti')).toBe(true);

    const lamp = filterDameServices({ query: 'lampione rotto' });
    expect(lamp.some((s) => s.id === 'dime-segnalazioni-manutenzione')).toBe(true);

    const erp = filterDameServices({ query: 'casa popolare subentro' });
    expect(erp.some((s) => s.id === 'dime-erp-subentro')).toBe(true);

    const ferry = filterDameServices({ query: 'ferry lido' });
    expect(ferry.some((s) => s.id === 'extra-avm-ferry-lido')).toBe(true);
  });

  it('applica correttamente i filtri categoria, bandi e senza SPID', () => {
    const noCalls = filterDameServices({ hideCalls: true });
    expect(noCalls.every((s) => s.kind !== 'call')).toBe(true);
    expect(noCalls.length).toBeLessThan(DAME_SERVICES.length);

    const noSpid = filterDameServices({ noSpidOnly: true });
    expect(noSpid.every((s) => !s.spid)).toBe(true);
    expect(noSpid.length).toBeGreaterThan(15);
  });
});
