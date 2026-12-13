import { useMemo, useState } from 'react';
import { Button, Field, Input, Modal } from '../components/ui';
import { fromFils, kwd, toFils } from '../lib/format';
import type { SalePayload } from './offline';

type Mode = 'cash' | 'card' | 'split';

/** Suggested notes for quick cash entry: exact, then the next round KWD amounts above the total. */
function quickAmounts(totalFils: number): number[] {
  const out = new Set<number>([totalFils]);
  for (const note of [1000, 5000, 10000, 20000, 50000]) {
    const v = Math.ceil(totalFils / note) * note;
    if (v > totalFils) out.add(v);
    if (out.size >= 4) break;
  }
  return [...out].slice(0, 4);
}

export function PaymentModal({ totalFils, onClose, onPay, busy }: { totalFils: number; onClose: () => void; onPay: (p: SalePayload['payments']) => void; busy: boolean }) {
  const [mode, setMode] = useState<Mode>('cash');
  const [given, setGiven] = useState('');
  const [ref, setRef] = useState('');
  const [splitCash, setSplitCash] = useState('');
  const quick = useMemo(() => quickAmounts(totalFils), [totalFils]);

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
    <Modal title="الدفع" onClose={onClose} wide footer={<>
      <Button size="lg" loading={busy} disabled={!payments} onClick={() => payments && onPay(payments)} style={{ flex: 1 }}>
        تأكيد الدفع {kwd(fromFils(totalFils))}
      </Button>
      <Button size="lg" variant="outline" onClick={onClose}>رجوع</Button>
    </>}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="muted">المطلوب</span>
        <span className="num" style={{ fontSize: 32, fontWeight: 600 }}>{kwd(fromFils(totalFils))}</span>
      </div>
      <div className="shelf-tabs" role="tablist">
        {([['cash', 'نقداً'], ['card', 'بطاقة (جهاز كي نت)'], ['split', 'نقداً + بطاقة']] as [Mode, string][]).map(([m, l]) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`shelf-tab ${mode === m ? 'active' : ''}`} style={{ height: 48, flex: 1 }} onClick={() => setMode(m)}>{l}</button>
        ))}
      </div>

      {mode === 'cash' && (
        <>
          <div className="quick-cash">
            {quick.map((q) => (
              <Button key={q} variant={givenFils === q ? 'primary' : 'outline'} onClick={() => setGiven(fromFils(q))}>
                {q === totalFils ? 'المبلغ بالضبط' : kwd(fromFils(q), false)}
              </Button>
            ))}
          </div>
          <Field label="المبلغ المستلم (د.ك)">
            <Input ltr inputMode="decimal" className="pos-search" value={given} onChange={(e) => setGiven(e.target.value)} autoFocus placeholder="0.000" />
          </Field>
          {given && (change >= 0
            ? <div className="change-box">الباقي للعميل <strong className="num">{kwd(fromFils(change))}</strong></div>
            : <div className="banner red">المبلغ أقل من المطلوب بـ <span className="num">{kwd(fromFils(-change))}</span></div>)}
        </>
      )}

      {mode === 'card' && (
        <>
          <div className="banner blue">ادفع المبلغ على جهاز كي نت أولاً، ثم أدخل رقم المرجع من إيصال الجهاز.</div>
          <Field label="رقم مرجع العملية">
            <Input ltr className="pos-search" value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
          </Field>
        </>
      )}

      {mode === 'split' && (
        <>
          <div className="grid-2">
            <Field label="الجزء النقدي (د.ك)"><Input ltr inputMode="decimal" className="pos-search" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} autoFocus /></Field>
            <Field label="الجزء بالبطاقة (د.ك)"><Input ltr className="pos-search" value={splitCash ? fromFils(splitCardFils) : ''} readOnly /></Field>
          </div>
          <Field label="رقم مرجع جهاز كي نت"><Input ltr className="pos-search" value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        </>
      )}
    </Modal>
  );
}
