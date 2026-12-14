import { useT } from '../i18n.jsx';
import CollapsibleCard from './CollapsibleCard.jsx';
import NameListAdmin from './NameListAdmin.jsx';

const BANK_TEXT = {
  heading: 'Receiving Banks', empty: 'No receiving banks yet.', name: 'Receiving bank name',
  add: 'Add bank', edit: 'Edit bank', del: 'Delete bank',
  added: 'Receiving bank added.', saved: 'Receiving bank saved.', deleted: 'Receiving bank deleted.',
  exists: 'That receiving bank already exists.', confirm: 'Delete the receiving bank "{name}"?'
};
const METHOD_TEXT = {
  heading: 'Payment Methods', empty: 'No payment methods yet.', name: 'Payment method name',
  add: 'Add method', edit: 'Edit method', del: 'Delete method',
  added: 'Payment method added.', saved: 'Payment method saved.', deleted: 'Payment method deleted.',
  exists: 'That payment method already exists.', confirm: 'Delete the payment method "{name}"?'
};
const SPECIAL_TEXT = {
  heading: 'Special Income Categories', empty: 'No categories yet.', name: 'Category name',
  add: 'Add category', edit: 'Edit category', del: 'Delete category',
  added: 'Category added.', saved: 'Category saved.', deleted: 'Category deleted.',
  exists: 'That category already exists.', confirm: 'Delete the category "{name}"?'
};
const PROVIDER_TEXT = {
  heading: 'Service Providers', empty: 'No service providers yet.', name: 'Service provider name',
  add: 'Add provider', edit: 'Edit provider', del: 'Delete provider',
  added: 'Service provider added.', saved: 'Service provider saved.', deleted: 'Service provider deleted.',
  exists: 'That service provider already exists.', confirm: 'Delete the service provider "{name}"?'
};

/** Admin > Financial: the receiving banks, payment methods, special income categories and service providers. */
export default function FinancialAdmin() {
  const t = useT();
  return (
    <CollapsibleCard className="doc-types" title={t('Financial')}>
      <div className="financial-lists">
        <NameListAdmin api={window.api.receivingBanks} text={BANK_TEXT} />
        <NameListAdmin api={window.api.paymentMethods} text={METHOD_TEXT} />
        <NameListAdmin api={window.api.specialCategories} text={SPECIAL_TEXT} />
        <NameListAdmin api={window.api.serviceProviders} text={PROVIDER_TEXT} />
      </div>
    </CollapsibleCard>
  );
}
