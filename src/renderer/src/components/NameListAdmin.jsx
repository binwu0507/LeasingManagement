import { useEffect, useState } from 'react';
import { toast } from '../toast.js';
import { useT } from '../i18n.jsx';

const icon = (...paths) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {paths.map((d) => <path key={d} d={d} />)}
  </svg>
);
const ADD_ICON = icon('M12 5v14', 'M5 12h14');
const EDIT_ICON = icon('M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z');
const DELETE_ICON = icon('M3 6h18', 'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6', 'M10 11v6', 'M14 11v6');

// Words that don't tell two names apart ("Xiao AC Technician LLC" vs "Xiao AC Technician").
const NOISE = /\b(llc|inc|co|corp|company|ltd|the)\b/g;
const squash = (s) => s.toLowerCase().replace(NOISE, '').replace(/[^\p{L}\p{N}]/gu, '');
// The same words in any order, ignoring filler: "City of Anna" = "Anna City".
const FILLER = new Set(['of', 'and', 'the', 'llc', 'inc', 'co', 'corp', 'company', 'ltd']);
const wordSet = (s) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !FILLER.has(w)).sort().join(' ');

function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** True when two different names probably mean the same thing: same letters ignoring punctuation/LLC/Inc, one inside the other, or a typo apart. */
function looksSimilar(a, b) {
  const x = squash(a);
  const y = squash(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const words = wordSet(a);
  if (words && words === wordSet(b)) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length >= 4 && long.includes(short)) return true;
  const allowed = short.length >= 8 ? 2 : short.length >= 4 ? 1 : 0;
  return allowed > 0 && editDistance(x, y) <= allowed;
}

/**
 * Add / rename / delete a simple list of unique names, backed by `api` ({ list, add, update, remove }).
 * `text` holds the translatable strings: heading, empty, name, add, edit, del, added, saved, deleted, exists, confirm.
 * Every change is saved right away.
 */
export default function NameListAdmin({ api, text }) {
  const t = useT();
  const [items, setItems] = useState(null); // null while loading
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null); // { id, name }
  const [error, setError] = useState('');

  useEffect(() => {
    api.list().then((res) => (res.ok ? setItems(res.data) : setError(res.error)));
  }, [api]);

  const taken = (value, exceptId) => {
    const v = value.trim().toLowerCase();
    return !!v && (items || []).some((x) => x.id !== exceptId && x.name.toLowerCase() === v);
  };
  const duplicateNew = taken(name);
  const duplicateEdit = editing ? taken(editing.name, editing.id) : false;

  async function run(call, message) {
    const res = await call();
    if (!res.ok) {
      setError(res.error);
      return false;
    }
    setError('');
    setItems(res.data);
    toast(t(message));
    return true;
  }

  // Ask before saving a name that is probably an existing one spelled differently. Returns true to go ahead.
  const confirmSimilar = (value, exceptId) => {
    const match = (items || []).find((x) => x.id !== exceptId && looksSimilar(value, x.name));
    return !match || window.confirm(t('"{name}" looks similar to the existing "{existing}". Save it anyway?',
      { name: value.trim(), existing: match.name }));
  };

  async function add(e) {
    e.preventDefault();
    if (duplicateNew || !confirmSimilar(name)) return;
    if (await run(() => api.add(name), text.added)) {
      setName('');
      setAdding(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    if (duplicateEdit || !confirmSimilar(editing.name, editing.id)) return;
    if (await run(() => api.update(editing.id, editing.name), text.saved)) {
      setEditing(null);
    }
  }
  function remove(item) {
    if (window.confirm(t(text.confirm, { name: item.name }))) {
      run(() => api.remove(item.id), text.deleted);
    }
  }

  return (
    <div className="name-list">
      <h3>{t(text.heading)}</h3>
      {items && items.length === 0 && <p className="hint">{t(text.empty)}</p>}
      {items && items.length > 0 && (
        <ul className="type-list">
          {items.map((it) => (
            <li key={it.id}>
              {editing?.id === it.id ? (
                <form onSubmit={save} className="type-edit">
                  <input autoFocus value={editing.name} aria-label={t(text.name)}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    onKeyDown={(e) => e.key === 'Escape' && setEditing(null)} />
                  <button type="submit" className="primary" disabled={duplicateEdit || !editing.name.trim()}>{t('Save')}</button>
                  <button type="button" onClick={() => { setEditing(null); setError(''); }}>{t('Cancel')}</button>
                  {duplicateEdit && <span className="error">{t(text.exists)}</span>}
                </form>
              ) : (
                <>
                  <span className="type-name">{it.name}</span>
                  <button type="button" className="icon-btn" title={t(text.edit)} aria-label={t(text.edit)}
                    onClick={() => { setEditing({ id: it.id, name: it.name }); setError(''); }}>{EDIT_ICON}</button>
                  <button type="button" className="icon-btn danger" title={t(text.del)} aria-label={t(text.del)}
                    onClick={() => remove(it)}>{DELETE_ICON}</button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <form onSubmit={add} className="year-add">
          <label>
            {t(text.name)}
            <input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (setAdding(false), setName(''), setError(''))} />
          </label>
          <button type="submit" disabled={!name.trim() || duplicateNew}
            title={duplicateNew ? t(text.exists) : ''}>{t(text.add)}</button>
          <button type="button" onClick={() => { setAdding(false); setName(''); setError(''); }}>{t('Cancel')}</button>
          {duplicateNew && <span className="error">{t(text.exists)}</span>}
        </form>
      ) : (
        <button type="button" className="icon-btn" title={t(text.add)} aria-label={t(text.add)}
          onClick={() => setAdding(true)}>{ADD_ICON}</button>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
