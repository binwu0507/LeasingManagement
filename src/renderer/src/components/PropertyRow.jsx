import { Fragment } from 'react';
import { ICONS } from '../icons.jsx';
import { MONEY_COLUMNS, money, optMoney, netIncome, netFormula } from '../finance.js';
import { useT } from '../i18n.jsx';

export default function PropertyRow({ property: p, onEdit, onDelete, onPayments, onRepairs, onHoa, onReport }) {
  const t = useT();
  const net = netIncome(p);
  return (
    <tr>
      <td>{p.address}</td>
      {MONEY_COLUMNS.map((col, i) => (
        <Fragment key={col.field}>
          <td className={`num ${col.field === 'yearlyRent' || col.field === 'specialIncome' ? 'income' : 'cost'}`}>
            <div className="amount-cell">
            {col.field === 'yearlyRent' && (
              <button type="button" className="icon-btn inline" onClick={() => onPayments(p)}
                title={t('Payments')} aria-label={t('Payments')}>{ICONS.payments}</button>
            )}
            {col.field === 'repairCost' && (
              <button type="button" className="icon-btn inline small" onClick={() => onRepairs(p)}
                title={t('Repair cost')} aria-label={t('Repair cost')}>{ICONS.cost}</button>
            )}
            {col.field === 'repairCost' && (p.repairItems || []).length > 0 && (
              <span className="repair-count" title={t('Repairs: {count}', { count: p.repairItems.length })}>
                ×{p.repairItems.length}
              </span>
            )}
            {col.field === 'yearlyHoa' && (
              <button type="button" className="icon-btn inline" onClick={() => onHoa(p)}
                title={t('HOA')} aria-label={t('HOA')}>{ICONS.hoa}</button>
            )}
            <span className="amount">{col.optional ? optMoney(p[col.field]) : money.format(p[col.field])}</span>
            </div>
          </td>
          {i === 0 && <td className="num" title={t('Days of the year not covered by a lease')}>{p.vacantDays}</td>}
        </Fragment>
      ))}
      <td className={`num net-cell ${net < 0 ? 'loss' : 'gain'}`} title={netFormula(p, t, net)}>{money.format(net)}</td>
      <td className="row-actions">
        <button type="button" className="icon-btn edit" onClick={() => onEdit(p)}
          title={t('Edit')} aria-label={t('Edit')}>{ICONS.edit}</button>
        <button type="button" className="icon-btn" onClick={() => onReport(p)}
          title={t('Open PDF report')} aria-label={t('Open PDF report')}>{ICONS.report}</button>
        <button type="button" className="icon-btn danger" onClick={() => onDelete(p)}
          title={t('Delete')} aria-label={t('Delete')}>{ICONS.trash}</button>
      </td>
    </tr>
  );
}
