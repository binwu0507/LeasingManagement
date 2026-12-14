import { useEffect, useState } from 'react';
import { ICONS } from '../icons.jsx';
import { money as formatMoney, usDate } from '../finance.js';
import { toast } from '../toast.js';
import { useT } from '../i18n.jsx';
import CollapsibleCard from './CollapsibleCard.jsx';

const BLANK = { date: '', amount: '', payee: '', description: '' };
const fields = ({ date, amount, payee, description }) => ({ date, amount, payee, description });

/**
 * Properties page section: the realtor expenses of the selected year (not tied to a property).
 * Rows are added and edited in place; every confirmed change saves the whole list right away.
 */
export default function RealtorExpenses({ year }) {
  const t = useT();
  const [items, setItems] = useState(null); // null while loading
  const [providers, setProviders] = useState([]); // service provider names, for the payee autocomplete
  // The row being edited: { index, isNew, row }. A new row sits after the saved ones.
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadProviders = () =>
    window.api.serviceProviders.list().then((res) => res.ok && setProviders(res.data.map((p) => p.name)));

  useEffect(() => {
    setItems(null);
    setEditing(null);
    setError('');
    window.api.realtorExpenses.list(year).then((res) => (res.ok ? setItems(res.data) : setError(res.error)));
    loadProviders();
  }, [year]);

  const list = items || [];

  // Display order only: rows keep their index in the saved list, which edit and delete use.
  const [sort, setSort] = useState({ key: null, dir: 1 });
  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));
  const arrow = (key) => (sort.key === key ? (sort.dir === 1 ? ' ▲' : ' ▼') : '');
  const ariaSort = (key) => (sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none');
  // Payee filter: case-insensitive "contains"; a row being edited stays visible.
  const [payeeFilter, setPayeeFilter] = useState('');
  const needle = payeeFilter.trim().toLowerCase();
  const rows = list.map((it, i) => ({ it, i }))
    .filter(({ it, i }) => !needle || it.payee.toLowerCase().includes(needle) || (editing && !editing.isNew && editing.index === i));
  const shownTotal = rows.reduce((sum, { it }) => sum + it.amount, 0);
  if (sort.key) {
    rows.sort((a, b) => {
      const x = a.it[sort.key];
      const y = b.it[sort.key];
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || a.i - b.i;
    });
  }
  const sortHeader = (key, label) => (
    <th className="sortable" aria-sort={ariaSort(key)}>
      <button type="button" className="link" onClick={() => toggleSort(key)}>{t(label)}{arrow(key)}</button>
    </th>
  );

  // Saves the whole list; true on success. A payee that is new is added to the service providers.
  async function persist(next, message) {
    setBusy(true);
    const res = await window.api.realtorExpenses.save(year, next.map(fields));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    setError('');
    setItems(res.data);
    loadProviders();
    toast(t(message));
    return true;
  }

  const startAdd = () => { setError(''); setEditing({ index: list.length, isNew: true, row: BLANK }); };
  const startEdit = (i) => { setError(''); setEditing({ index: i, isNew: false, row: fields(list[i]) }); };
  const cancel = () => { setEditing(null); setError(''); };
  const setField = (e) => setEditing((ed) => ({ ...ed, row: { ...ed.row, [e.target.name]: e.target.value } }));

  async function commit() {
    if (busy) {
      return;
    }
    const next = editing.isNew ? [...list, editing.row] : list.map((it, i) => (i === editing.index ? editing.row : it));
    if (await persist(next, 'Saved.')) {
      setEditing(null);
    }
  }
  async function remove(i) {
    if (window.confirm(t('Delete this expense?'))) {
      await persist(list.filter((_, j) => j !== i), 'Deleted.');
    }
  }
  const onKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  // Payee typed in the open row that is not a service provider yet; saving adds it to the list.
  const typed = editing ? editing.row.payee.trim() : '';
  const isNewProvider = typed !== '' && !providers.some((n) => n.toLowerCase() === typed.toLowerCase());

  const editRow = (key) => (
    <tr key={key} className="editing">
      <td><input type="date" name="date" value={editing.row.date} onChange={setField} onKeyDown={onKey}
        min={`${year}-01-01`} max={`${year}-12-31`} aria-label={t('Expense date')} autoFocus /></td>
      <td><input type="number" name="amount" min={0} step={0.01} value={editing.row.amount}
        onChange={setField} onKeyDown={onKey} aria-label={t('Expense amount')} /></td>
      <td><input type="text" name="payee" value={editing.row.payee} list="realtor-payee-names" maxLength={60}
        autoComplete="off" onChange={setField} onKeyDown={onKey} aria-label={t('Payee')} /></td>
      <td><input type="text" name="description" value={editing.row.description}
        onChange={setField} onKeyDown={onKey} aria-label={t('Expense description')} /></td>
      <td className="row-actions">
        <button type="button" className="icon-btn ok" onClick={commit} disabled={busy}
          title={t('Done')} aria-label={t('Done')}>{ICONS.check}</button>
        <button type="button" className="icon-btn danger" onClick={cancel}
          title={t('Cancel')} aria-label={t('Cancel')}>{ICONS.remove}</button>
      </td>
    </tr>
  );

  return (
    <CollapsibleCard className="year-section" title={t('Realtor Expenses - {year}', { year })}>
      <div className="repair-scroll realtor-scroll">
        <table className="repair-table">
          <thead>
            <tr>
              {sortHeader('date', 'Date')}
              {sortHeader('amount', 'Amount ($)')}
              <th>
                <div className="th-with-filter">
                  <span>{t('Payee')}</span>
                  <input type="search" className="th-filter" value={payeeFilter} list="realtor-payee-names"
                    placeholder={t('Filter')} aria-label={t('Filter by payee')} autoComplete="off"
                    onChange={(e) => setPayeeFilter(e.target.value)} />
                </div>
              </th>
              <th>{t('Description')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items && list.length === 0 && !editing && (
              <tr className="empty"><td colSpan={5}>{t('No realtor expenses yet.')}</td></tr>
            )}
            {items && list.length > 0 && rows.length === 0 && (
              <tr className="empty"><td colSpan={5}>{t('No expenses match the filter.')}</td></tr>
            )}
            {rows.map(({ it, i }) => (editing && !editing.isNew && editing.index === i ? editRow(it.id) : (
              <tr key={it.id}>
                <td>{usDate(it.date)}</td>
                <td className="num">{formatMoney.format(it.amount)}</td>
                <td>{it.payee}</td>
                <td>{it.description}</td>
                <td className="row-actions">
                  <button type="button" className="icon-btn edit" onClick={() => startEdit(i)} disabled={!!editing || busy}
                    title={t('Edit')} aria-label={t('Edit')}>{ICONS.edit}</button>
                  <button type="button" className="icon-btn danger" onClick={() => remove(i)} disabled={!!editing || busy}
                    title={t('Delete')} aria-label={t('Delete')}>{ICONS.trash}</button>
                </td>
              </tr>
            )))}
            {editing && editing.isNew && editRow('new')}
          </tbody>
        </table>
      </div>
      <datalist id="realtor-payee-names">
        {providers.map((name) => <option key={name} value={name} />)}
      </datalist>
      <div className="repair-footer">
        <button type="button" onClick={startAdd} disabled={items === null || !!editing || busy}>{t('+ Add expense')}</button>
        <span className="repair-summary">
          {t('Expenses: {count}', { count: rows.length })}
          <span className="sep" aria-hidden="true">·</span>
          {t('Amount: {total}', { total: formatMoney.format(shownTotal) })}
        </span>
      </div>
      {isNewProvider && (
        <p className="hint">{t('New service providers will be added: {names}', { names: typed })}</p>
      )}
      {error && <p className="error">{error}</p>}
    </CollapsibleCard>
  );
}
