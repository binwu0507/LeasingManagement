import { beforeEach, describe, expect, it } from 'vitest';
import { store, freshDb, house } from './helpers.mjs';

beforeEach(() => {
  freshDb();
  store.addYear(2025);
  store.addYear(2026);
});

const expense = (over = {}) => ({ date: '2025-03-01', amount: 500, payee: '', description: 'Listing fee', ...over });
const providers = () => store.listLookup('serviceProviders').map((p) => p.name);

describe('realtor expenses', () => {
  it('starts empty and keeps each year separate', () => {
    expect(store.listRealtorExpenses(2025)).toEqual([]);
    store.saveRealtorExpenses(2025, [expense({ payee: 'Acme Realty' })]);
    expect(store.listRealtorExpenses(2025)).toHaveLength(1);
    expect(store.listRealtorExpenses(2026)).toEqual([]);
  });

  it('saves the list as given, replacing the earlier one, oldest first', () => {
    store.saveRealtorExpenses(2025, [expense({ amount: 1 })]);
    const saved = store.saveRealtorExpenses(2025, [
      expense({ date: '2025-06-01', amount: 200, description: 'B' }),
      expense({ date: '2025-02-01', amount: 100, description: 'A' })
    ]);
    expect(saved.map((e) => [e.date, e.amount, e.description])).toEqual([
      ['2025-02-01', 100, 'A'], ['2025-06-01', 200, 'B']
    ]);
    expect(store.saveRealtorExpenses(2025, [])).toEqual([]);
  });

  it('uses the same service providers as repair costs, adding a new one for an unknown payee', () => {
    const p = store.addProperty(house());
    store.addHousesToYear(2025, [p.id]);
    const r = store.list(2025).find((x) => x.propertyId === p.id);
    store.update(r.id, {
      yearlyRent: r.yearlyRent, propertyTax: r.propertyTax, yearlyHoa: r.yearlyHoa, mortgage: r.mortgage,
      insurance: r.insurance, mortgageInterest: r.mortgageInterest,
      repairItems: [{ date: '2025-03-01', amount: 10, contractor: 'Acme', description: 'x' }]
    });
    const saved = store.saveRealtorExpenses(2025, [
      expense({ payee: 'ACME' }), expense({ payee: '  Bright Realty ' }), expense({ payee: '   ' })
    ]);
    expect(providers()).toEqual(['Acme', 'Bright Realty']);
    expect(saved.map((e) => e.payee)).toEqual(['Acme', 'Bright Realty', '']);
  });

  it('shows a renamed provider, and blocks deleting one that an expense uses', () => {
    store.saveRealtorExpenses(2025, [expense({ payee: 'Acme' })]);
    const id = store.listLookup('serviceProviders')[0].id;
    store.updateLookup('serviceProviders', id, 'Acme Realty');
    expect(store.listRealtorExpenses(2025)[0].payee).toBe('Acme Realty');
    expect(() => store.deleteLookup('serviceProviders', id)).toThrow(/used by repair items or realtor expenses/);
    store.saveRealtorExpenses(2025, []);
    expect(store.deleteLookup('serviceProviders', id)).toEqual([]);
  });

  it('rejects bad items and leaves the saved list and the providers alone', () => {
    store.saveRealtorExpenses(2025, [expense({ payee: 'Keep' })]);
    expect(() => store.saveRealtorExpenses(2025, [expense({ payee: 'New One', date: '2026-01-01' })])).toThrow(/must be in 2025|date must be in 2025/);
    expect(() => store.saveRealtorExpenses(2025, [expense({ date: 'nope' })])).toThrow(/Realtor expense 1: date/);
    expect(() => store.saveRealtorExpenses(2025, [expense({ amount: -1 })])).toThrow(/amount/);
    expect(() => store.saveRealtorExpenses(2025, [expense({ payee: 'x'.repeat(61) })])).toThrow(/payee name is too long/);
    expect(() => store.saveRealtorExpenses(2025, 'oops')).toThrow(/must be a list/);
    expect(store.listRealtorExpenses(2025).map((e) => e.payee)).toEqual(['Keep']);
    expect(providers()).toEqual(['Keep']);
  });

  it('needs a year that exists', () => {
    expect(() => store.saveRealtorExpenses(2030, [expense({ date: '2030-01-01' })])).toThrow(/not found/);
    expect(() => store.listRealtorExpenses('abc')).toThrow(/Year must be/);
  });
});
