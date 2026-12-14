import type { OrderDetail } from '../api/types';
import { dateTime, money, paymentMethod } from '../lib/format';
import { t } from '../i18n';

export function printReceipt() {
  document.body.classList.add('print-receipt');
  const done = () => { document.body.classList.remove('print-receipt'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 2000);
}

/** Receipt for an 80 mm thermal printer. A sale made offline has no number until it syncs. */
export function Receipt({ sale, location, cashier, pending, returnDays = 14 }: { sale: OrderDetail; location?: string; cashier?: string; pending?: boolean; returnDays?: number }) {
  const cash = sale.payments.find((p) => p.provider === 'cash');
  const change = cash?.cash_given ? Number(cash.cash_given) - Number(cash.amount) : 0;
  return (
    <div className="receipt print-area">
      <h2>{t('دار وجد')}</h2>
      <div className="c">{location}</div>
      <hr />
      <div>{t('فاتورة:')} <span className="r">{sale.invoice_number ?? (pending ? t('تُرقم عند المزامنة') : '—')}</span></div>
      <div>{t('التاريخ:')} {dateTime(sale.created_at)}</div>
      {cashier && <div>{t('البائع:')} {cashier}</div>}
      {sale.customer_phone && <div>{t('العميل:')} <span className="r">{sale.customer_phone}</span></div>}
      <hr />
      <table>
        <tbody>
          {sale.items.map((i) => (
            <tr key={i.id}>
              <td>{i.title}<br />{i.quantity} × {money(i.unit_price, sale.currency, false)}{Number(i.line_discount) > 0 && ` − ${money(i.line_discount, sale.currency, false)}`}</td>
              <td className="r">{money(i.line_total, sale.currency, false)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <hr />
      <table>
        <tbody>
          {Number(sale.discount) > 0 && <tr><td>{t('خصم')}</td><td className="r">− {money(sale.discount, sale.currency, false)}</td></tr>}
          <tr className="big"><td>{t('الإجمالي')}</td><td className="r">{money(sale.total, sale.currency)}</td></tr>
          {sale.payments.map((p) => (
            <tr key={p.id}><td>{p.provider === 'cash' ? t('نقداً') : `${paymentMethod.card}${p.reference ? ` (${p.reference})` : ''}`}</td><td className="r">{money(p.amount, sale.currency, false)}</td></tr>
          ))}
          {cash?.cash_given && <tr><td>{t('المستلم')}</td><td className="r">{money(cash.cash_given, sale.currency, false)}</td></tr>}
          {change > 0 && <tr className="big"><td>{t('الباقي')}</td><td className="r">{money(change, sale.currency, false)}</td></tr>}
        </tbody>
      </table>
      <hr />
      <div className="c">{t('شكراً لزيارتكم.')} {returnDays > 0 ? t('الاسترجاع خلال {0} يوماً مع الفاتورة.', returnDays) : ''}</div>
      <div className="c">darwajd.com</div>
    </div>
  );
}
