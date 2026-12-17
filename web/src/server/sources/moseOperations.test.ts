import { describe, expect, it } from 'vitest';
import { normalizeMoseStatus, parseMoseOperationsHtml } from './moseOperations';

const SAMPLE_HTML = `
<html><body>
<table>
  <tr><th>wdt_ID</th><th>wdt_last_edited_at</th><th>Data</th><th>Orario</th></tr>
  <tr><td>1</td><td>27/11/2026 02:17 PM</td><td>28/11/2026</td><td>08:30</td></tr>
</table>
<table>
  <tr><th>wdt_ID</th><th>wdt_last_edited_at</th><th>BOCCHE DI PORTO</th><th>BARRIERE</th><th>STATO</th></tr>
  <tr><td>1</td><td>27/11/2026 11:36 AM</td><td>Bocca di Lido</td><td>Barriera di Treporti</td><td>Paratoie in recesso</td></tr>
  <tr><td>2</td><td>27/11/2026 11:36 AM</td><td>Bocca di Lido</td><td>Barriera di San Nicol&ograve;</td><td>Paratoie sollevate</td></tr>
  <tr><td>3</td><td>27/11/2026 09:57 AM</td><td>Bocca di Malamocco</td><td>Barriera di Malamocco</td><td>Paratoie in sollevamento</td></tr>
  <tr><td>4</td><td>27/11/2026 11:36 AM</td><td>Bocca di Chioggia</td><td>Barriera di Chioggia</td><td>Paratoie in recesso</td></tr>
</table>
<table>
  <tr><th>wdt_ID</th><th>STAGIONE</th><th>NUMERO CHIUSURE</th><th>ANNO</th><th>NUMERO CHIUSURE</th></tr>
  <tr><td>1</td><td>2020/2021</td><td>20</td><td>2020</td><td>13</td></tr>
  <tr><td>2</td><td>2025/2026</td><td>49</td><td>2025</td><td>27</td></tr>
  <tr><td>3</td><td>2026/2027 (in corso)</td><td>10</td><td>2026 (in corso)</td><td>42</td></tr>
</table>
<table>
  <tr><th>wdt_ID</th><th>N</th><th>CODICE</th><th>DATA</th><th>BARRIERE CHIUSE</th><th>DURATA CHIUSURA*</th><th>MASSIMO IN MARE (ZMPS)</th></tr>
  <tr><td>52</td><td>159</td><td>[0006/2026-2027]</td><td>18.11.2026 mattina</td><td>Tutte</td><td>04:11 Lido 04:11 Malamocco</td><td>104 cm Piattaforma CNR 110 cm Lido mare</td></tr>
  <tr><td>53</td><td>160</td><td>[0007/2026-2027]</td><td>19.11.2026 mattina</td><td>Solo Lido</td><td>02:48 Lido</td><td>98 cm Piattaforma CNR 102 cm Lido mare</td></tr>
</table>
</body></html>
`;

describe('moseOperations parser', () => {
  it('normalizza gli stati testuali delle paratoie', () => {
    expect(normalizeMoseStatus('Paratoie in recesso')).toBe('ABBASSATO');
    expect(normalizeMoseStatus('Paratoie in sollevamento')).toBe('IN_SOLLEVAMENTO');
    expect(normalizeMoseStatus('Paratoie sollevate')).toBe('ATTIVATO');
    expect(normalizeMoseStatus('')).toBe('NON_DISPONIBILE');
  });

  it('estrae barriere live, prossima chiusura, sintesi stagioni/anni ed eventi', () => {
    const parsed = parseMoseOperationsHtml(SAMPLE_HTML);

    expect(parsed.scheduledClosure).toEqual({
      date: '28/11/2026',
      time: '08:30',
      updatedAt: '27/11/2026 02:17 PM',
    });

    expect(parsed.barriers).toHaveLength(4);
    expect(parsed.barriers.find((b) => b.gateId === 'mose-lido-treporti')?.status).toBe('ABBASSATO');
    expect(parsed.barriers.find((b) => b.gateId === 'mose-lido-sannicolo')?.status).toBe('ATTIVATO');
    expect(parsed.barriers.find((b) => b.gateId === 'mose-malamocco')?.status).toBe('IN_SOLLEVAMENTO');
    expect(parsed.barriers.find((b) => b.gateId === 'mose-chioggia')?.status).toBe('ABBASSATO');

    expect(parsed.seasons).toHaveLength(3);
    expect(parsed.seasons[2]).toEqual({ season: '2026/2027', closures: 10, inProgress: true });
    expect(parsed.totalClosures).toBe(79);
    expect(parsed.years).toHaveLength(3);

    expect(parsed.events).toHaveLength(2);
    expect(parsed.events[0].number).toBe(160);
    expect(parsed.events[0].code).toBe('0007/2026-2027');
    expect(parsed.events[0].maxSeaCm).toBe(102);
    expect(parsed.events[0].durationMinutes).toBe(168);
    expect(parsed.events[1].maxSeaCm).toBe(110);
    expect(parsed.events[1].durationMinutes).toBe(251);
  });
});
