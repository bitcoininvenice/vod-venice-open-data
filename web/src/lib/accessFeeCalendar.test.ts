import { describe, expect, it } from 'vitest';
import {
  ACCESS_FEE_2027_MONTHS,
  ACCESS_FEE_2027_TOTAL_DAYS,
  buildMonthGrid,
  checkAccessFeeDate,
  estimateAccessFeeTariff,
} from './accessFeeCalendar';

describe('accessFeeCalendar', () => {
  it('contiene esattamente 72 giornate ufficiali per il 2027 distribuite nei 6 mesi', () => {
    expect(ACCESS_FEE_2027_TOTAL_DAYS).toBe(72);
    expect(ACCESS_FEE_2027_MONTHS.map((m) => m.days.length)).toEqual([4, 17, 15, 15, 14, 7]);
  });

  it('riconosce giornate attive, festivita e giornate a ingresso libero', () => {
    const easter = checkAccessFeeDate('2027-03-28');
    expect(easter.active).toBe(true);
    expect(easter.isHoliday).toBe(true);
    expect(easter.holidayIt).toBe('Pasqua');

    const aprilWeekday = checkAccessFeeDate('2027-04-28');
    expect(aprilWeekday.active).toBe(true);
    expect(aprilWeekday.isHoliday).toBe(false);

    const ferragosto = checkAccessFeeDate('2027-08-15');
    expect(ferragosto.active).toBe(true);
    expect(ferragosto.isHoliday).toBe(true);

    const freeDay = checkAccessFeeDate('2027-04-14');
    expect(freeDay.active).toBe(false);
    expect(freeDay.hours).toBeNull();
  });

  it('costruisce correttamente la griglia mensile con lunedi come primo giorno', () => {
    // 1 marzo 2027 e lunedi -> offset 0, 31 giorni
    const mar = buildMonthGrid(2027, 3);
    expect(mar[0]).toBe(1);
    expect(mar.length).toBe(31);

    // 1 aprile 2027 e giovedi -> offset 3 (L, M, M vuoti), 30 giorni
    const apr = buildMonthGrid(2027, 4);
    expect(apr.slice(0, 4)).toEqual([null, null, null, 1]);
    expect(apr.length).toBe(33);
  });

  it('stima correttamente la tariffa 5 EUR (almeno 4 giorni prima) e 10 EUR (last minute)', () => {
    expect(estimateAccessFeeTariff('2027-04-10', '2027-04-06')).toEqual({
      priceEur: 5,
      tier: 'early',
      daysUntilVisit: 4,
    });
    expect(estimateAccessFeeTariff('2027-04-10', '2027-04-07')).toEqual({
      priceEur: 10,
      tier: 'late',
      daysUntilVisit: 3,
    });
    expect(estimateAccessFeeTariff('2027-04-10', '2027-04-10')).toEqual({
      priceEur: 10,
      tier: 'late',
      daysUntilVisit: 0,
    });
    expect(estimateAccessFeeTariff('2027-04-09', '2027-04-10')).toBeNull();
  });
});
