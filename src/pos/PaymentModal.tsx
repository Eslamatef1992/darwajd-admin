import { useMemo, useState } from 'react';
import { Button, Field, Input, Modal } from '../components/ui';
import { currencyUnit, fromFils, money, toFils, zeroFor } from '../lib/format';
import type { SalePayload } from './offline';
import { t } from '../i18n';

type Mode = 'cash' | 'card' | 'split';

/** Banknotes per currency, in thousandths, for quick cash entry. */
const notes: Record<string, number[]> = {
  KWD: [1000, 5000, 10000, 20000, 50000], BHD: [1000, 5000, 10000, 20000], OMR: [1000, 5000, 10000, 20000, 50000],
  SAR: [10000, 50000, 100000, 200000, 500000], AED: [10000, 50000, 100000, 200000, 500000], QAR: [10000, 50000, 100000, 200000, 500000],
};

/** Suggested amounts: exact, then the next round banknote amounts above the total. */
function quickAmounts(totalFils: number, currency: string): number[] {
  const out = new Set<number>([totalFils]);
  for (const note of notes[currency] ?? notes.KWD) {
    const v = Math.ceil(totalFils / note) * note;
    if (v > totalFils) out.add(v);
    if (out.size >= 4) break;
  }
  return [...out].slice(0, 4);
}

export function PaymentModal({ currency = 'KWD', totalFils, onClose, onPay, busy }: { currency?: string; totalFils: number; onClose: () => void; onPay: (p: SalePayload['payments']) => void; busy: boolean }) {
  const [mode, setMode] = useState<Mode>('cash');
  const [given, setGiven] = useState('');
  const [ref, setRef] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const kw = currency === 'KWD';
  const quick = useMemo(() => quickAmounts(totalFils, currency), [totalFils, currency]);

  const givenFils = toFils(given);
  const change = givenFils - totalFils;
  const splitCashFils = Math.min(toFils(splitCash), totalFils);
  const splitCardFils = totalFils - splitCashFils;

  let payments: SalePayload['payments'] | null = null;
  if (mode === 'cash' && givenFils >= totalFils) payments = [{ method: 'cash', amount: fromFils(totalFils), cash_given: fromFils(givenFils) }];
  if (mode === 'card' && ref.trim()) payments = [{ method: 'card', amount: fromFils(totalFils), reference: ref.trim() }];
  if (mode === 'split' && splitCashFils > 0 && splitCardFils > 0 && ref.trim()) {
    payments = [{ method: 'cash', amount: fromFils(splitCashFils), cash_given: fromFils(splitCashFils) }, { method: 'card', amount: fromFils(splitCardFils), reference: ref.trim() }];
  }

  return (
    <Modal title={t('الدفع')} onClose={onClose} wide footer={<>
      <Button size="lg" loading={busy} disabled={!payments} onClick={() => payments && onPay(payments)} style={{ flex: 1 }}>
        {t('تأكيد الدفع')} {money(fromFils(totalFils), currency)}
      </Button>
      <Button size="lg" variant="outline" onClick={onClose}>{t('رجوع')}</Button>
    </>}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="muted">{t('المطلوب')}</span>
        <span className="num" style={{ fontSize: 32, fontWeight: 600 }}>{money(fromFils(totalFils), currency)}</span>
      </div>
      <div className="shelf-tabs" role="tablist">
        {([['cash', t('نقداً')], ['card', kw ? t('بطاقة (جهاز كي نت)') : t('بطاقة (جهاز الدفع)')], ['split', t('نقداً + بطاقة')]] as [Mode, string][]).map(([m, l]) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`shelf-tab ${mode === m ? 'active' : ''}`} style={{ height: 48, flex: 1 }} onClick={() => setMode(m)}>{l}</button>
        ))}
      </div>

      {mode === 'cash' && (
        <>
          <div className="quick-cash">
            {quick.map((q) => (
              <Button key={q} variant={givenFils === q ? 'primary' : 'outline'} onClick={() => setGiven(fromFils(q))}>
                {q === totalFils ? t('المبلغ بالضبط') : money(fromFils(q), currency, false)}
              </Button>
            ))}
          </div>
          <Field label={t('المبلغ المستلم ({0})', currencyUnit(currency))}>
            <Input ltr inputMode="decimal" className="pos-search" value={given} onChange={(e) => setGiven(e.target.value)} autoFocus placeholder={zeroFor(currency)} />
          </Field>
          {given && (change >= 0
            ? <div className="change-box">{t('الباقي للعميل')} <strong className="num">{money(fromFils(change), currency)}</strong></div>
            : <div className="banner red">{t('المبلغ أقل من المطلوب بـ')} <span className="num">{money(fromFils(-change), currency)}</span></div>)}
        </>
      )}

      {mode === 'card' && (
        <>
          <div className="banner blue">{kw ? t('ادفع المبلغ على جهاز كي نت أولاً، ثم أدخل رقم المرجع من إيصال الجهاز.') : t('ادفع المبلغ على جهاز الدفع أولاً، ثم أدخل رقم المرجع من إيصال الجهاز.')}</div>
          <Field label={t('رقم مرجع العملية')}>
            <Input ltr className="pos-search" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
          </Field>
        </>
      )}

      {mode === 'split' && (
        <>
          <div className="grid-2">
            <Field label={t('الجزء النقدي ({0})', currencyUnit(currency))}><Input ltr inputMode="decimal" className="pos-search" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} autoFocus /></Field>
            <Field label={t('الجزء بالبطاقة ({0})', currencyUnit(currency))}><Input ltr className="pos-search" value={splitCash ? fromFils(splitCardFils) : ''} readOnly /></Field>
          </div>
          <Field label={kw ? t('رقم مرجع جهاز كي نت') : t('رقم مرجع جهاز الدفع')}><Input ltr className="pos-search" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        </>
      )}
    </Modal>
  );
}
