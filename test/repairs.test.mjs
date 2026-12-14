import { beforeEach, describe, expect, it } from 'vitest';
import { store, freshDb, house } from './helpers.mjs';

beforeEach(freshDb);

function yearRecord() {
  const p = store.addProperty(house());
  store.addYear(2025);
  store.addHousesToYear(2025, [p.id]);
  return store.list(2025).find((r) => r.propertyId === p.id);
}

const figures = (r) => ({ yearlyRent: r.yearlyRent, propertyTax: r.propertyTax, yearlyHoa: r.yearlyHoa, mortgage: r.mortgage, insurance: r.insurance, mortgageInterest: r.mortgageInterest });
const item = (over = {}) => ({ date: '2025-03-01', amount: 100, contractor: '', description: 'Fix', ...over });
const save = (r, repairItems) => store.update(r.id, { ...figures(r), repairItems });
const providers = () => store.listLookup('serviceProviders').map((p) => p.name);

describe('repair contractors and service providers', () => {
  it('adds a service provider for a contractor that is new, and reuses it afterwards', () => {
    const r = yearRecord();
    expect(providers()).toEqual([]);
    save(r, [item({ contractor: "  Lowe's " }), item({ contractor: 'Acme Plumbing' })]);
    expect(providers()).toEqual(['Acme Plumbing', "Lowe's"]);
    // Same names again, in another case: no new providers, and the stored spelling is shown.
    const again = save(r, [item({ contractor: "LOWE'S" }), item({ contractor: 'acme plumbing' })]);
    expect(providers()).toEqual(['Acme Plumbing', "Lowe's"]);
    expect(again.repairItems.map((i) => i.contractor)).toEqual(["Lowe's", 'Acme Plumbing']);
  });

  it('leaves a repair without a contractor unlinked', () => {
    const r = yearRecord();
    const u = save(r, [item({ contractor: '   ' })]);
    expect(providers()).toEqual([]);
    expect(u.repairItems[0].contractor).toBe('');
  });

  it('shows a renamed provider on its existing repairs', () => {
    const r = yearRecord();
    save(r, [item({ contractor: 'Acme' })]);
    const id = store.listLookup('serviceProviders')[0].id;
    store.updateLookup('serviceProviders', id, 'Acme Plumbing');
    expect(store.get(r.id).repairItems[0].contractor).toBe('Acme Plumbing');
  });

  it('will not delete a provider that a repair uses, but deletes it once it is unused', () => {
    const r = yearRecord();
    save(r, [item({ contractor: 'Acme' })]);
    const id = store.listLookup('serviceProviders')[0].id;
    expect(() => store.deleteLookup('serviceProviders', id)).toThrow(/used by repair items/);
    save(r, []);
    expect(store.deleteLookup('serviceProviders', id)).toEqual([]);
  });

  it('rejects a contractor name over 60 characters without adding a provider', () => {
    const r = yearRecord();
    expect(() => save(r, [item({ contractor: 'x'.repeat(61) })])).toThrow(/contractor name is too long/);
    expect(providers()).toEqual([]);
  });

  it('adds the provider when a repair is saved with a new year record too', () => {
    store.add(2025, { ...house(), yearlyRent: 0, propertyTax: 0, yearlyHoa: 0, mortgage: 0,
      repairItems: [item({ contractor: 'Greentech' })] });
    expect(providers()).toEqual(['Greentech']);
  });
});
