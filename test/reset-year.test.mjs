import { beforeEach, describe, expect, it } from 'vitest';
import { store, freshDb, house } from './helpers.mjs';

beforeEach(freshDb);

describe('resetYear', () => {
  it('zeroes one year\'s figures and repairs, and leaves other years and the houses alone', () => {
    const p = store.addProperty(house());
    store.addYear(2024);
    store.addYear(2025);
    store.addHousesToYear(2024, [p.id]);
    store.addHousesToYear(2025, [p.id]);
    const fill = (year) => {
      const r = store.list(year).find((x) => x.propertyId === p.id);
      return store.update(r.id, {
        yearlyRent: 0, propertyTax: 5000, yearlyHoa: 1200, mortgage: 900, insurance: 800, mortgageInterest: 4000,
        repairItems: [{ date: `${year}-03-01`, amount: 250, contractor: 'Acme', description: 'Fix' }]
      });
    };
    fill(2024);
    fill(2025);

    expect(store.resetYear(2025)).toBe(1);

    const r25 = store.list(2025)[0];
    expect(r25).toMatchObject({ propertyTax: 0, yearlyHoa: 0, mortgage: 0, insurance: null, mortgageInterest: null });
    expect(r25.repairItems).toEqual([]);
    const r24 = store.list(2024)[0];
    expect(r24.propertyTax).toBe(5000);
    expect(r24.repairItems).toHaveLength(1);
    expect(store.listProperties()).toHaveLength(1);
  });
});
