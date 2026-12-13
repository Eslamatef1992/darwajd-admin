import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { OrderDetail, OrderStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookCover, Button, Card, ConfirmModal, Field, Input, Modal, PageHeader, Pill, Textarea, useToast } from '../components/ui';
import { dateTime, fromFils, kwd, orderStatus, paymentMethod, paymentStatus, providerLabel, toFils } from '../lib/format';

/** Next step buttons for web orders (mirrors the API's allowed transitions). */
const nextSteps: Partial<Record<OrderStatus, { to: OrderStatus; label: string }[]>> = {
  paid: [{ to: 'processing', label: 'بدء التجهيز' }, { to: 'shipped', label: 'تسليم للمندوب' }],
  processing: [{ to: 'shipped', label: 'تسليم للمندوب' }],
  shipped: [{ to: 'delivered', label: 'تم التوصيل' }],
};
const cancellable: OrderStatus[] = ['pending_payment', 'payment_failed', 'paid', 'processing'];

const eventLabel: Record<string, string> = { status: 'تغيير الحالة', payment: 'الدفع', refund: 'استرجاع مبلغ', note: 'ملاحظة', pos_sale: 'بيع في المعرض', void: 'إلغاء البيع', return: 'استرجاع كتب' };

export function OrderDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const [confirm, setConfirm] = useState<{ to: OrderStatus; label: string } | null>(null);
  const [refundOpen, setRefundOpen] = useState(false);
  const [note, setNote] = useState('');

  const { data: o, isLoading, error } = useQuery({ queryKey: ['order', id], queryFn: () => api<OrderDetail>(`/admin/orders/${id}`) });
  const refresh = (d: OrderDetail) => {
    qc.setQueryData(['order', id], d);
    qc.invalidateQueries({ queryKey: ['orders'] });
  };

  const changeStatus = useMutation({
    mutationFn: (to: OrderStatus) => api<OrderDetail>(`/admin/orders/${id}/status`, { body: { status: to } }),
    onSuccess: (d) => {
      refresh(d);
      setConfirm(null);
      toast(d.status === 'shipped' && d.customer_email ? 'تم التحديث وأُرسل بريد الشحن للعميل' : 'تم تحديث حالة الطلب');
    },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const addNote = useMutation({
    mutationFn: () => api<OrderDetail>(`/admin/orders/${id}/notes`, { body: { note } }),
    onSuccess: (d) => { refresh(d); setNote(''); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });

  if (isLoading) return <div className="skeleton" style={{ height: 400 }} />;
  if (error || !o) return <Card pad><p>تعذر تحميل الطلب. <Link to="/orders">العودة للطلبات</Link></p></Card>;

  const a = o.shipping_address;
  const refundable = toFils(o.total) - toFils(o.refunded_total);
  const canRefund = user?.role === 'admin' && o.channel === 'web' && refundable > 0 && o.payments.some((p) => p.provider === 'upayments' && p.status === 'captured');

  return (
    <>
      <div className="small"><Link to="/orders">الطلبات</Link> / <span className="num">{o.number}</span></div>
      <PageHeader
        title={`طلب ${o.number}`}
        sub={<span className="row wrap">
          <Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill>
          <Pill tone={paymentStatus[o.payment_status].tone}>{paymentStatus[o.payment_status].label}</Pill>
          {o.channel === 'pos' ? <Pill tone="gray">المعرض</Pill> : <Pill tone="blue">الموقع</Pill>}
          <span className="muted small">{dateTime(o.created_at)}</span>
        </span>}
        actions={<div className="row wrap">
          {o.channel === 'web' && nextSteps[o.status]?.map((s, i) => (
            <Button key={s.to} variant={i === 0 ? 'primary' : 'outline'} onClick={() => setConfirm(s)}>{s.label}</Button>
          ))}
          {o.invoice_number && <Button variant="outline" onClick={() => window.print()}>طباعة الفاتورة</Button>}
          {canRefund && <Button variant="outline" onClick={() => setRefundOpen(true)}>استرجاع مبلغ</Button>}
          {o.channel === 'web' && cancellable.includes(o.status) && (
            <Button variant="ghost" style={{ color: 'var(--red)' }} onClick={() => setConfirm({ to: 'cancelled', label: 'إلغاء الطلب' })}>إلغاء الطلب</Button>
          )}
        </div>}
      />
      {o.status === 'payment_failed' && <div className="banner red">فشل الدفع عبر UPayments. أُرسل للعميل بريد بإعادة المحاولة، والكتب أعيدت للمخزون.</div>}
      {o.stock_conflict ? <div className="banner amber">هذا البيع تم دون اتصال وتجاوز المخزون المتاح. راجع جرد هذه الكتب.</div> : null}

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <div className="stack">
          <Card title={`الكتب (${o.items.reduce((s, i) => s + i.quantity, 0)})`}>
            <table className="table">
              <thead><tr><th /><th>الكتاب</th><th>السعر</th><th>الكمية</th><th>الإجمالي</th></tr></thead>
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td style={{ width: 56 }}><BookCover src={i.cover_url} title={i.title} /></td>
                    <td>
                      {i.book_id ? <Link to={`/books/${i.book_id}`}>{i.title}</Link> : i.title}
                      {i.returned_quantity > 0 && <div className="small" style={{ color: 'var(--red)' }}>مرتجع: <span className="num">{i.returned_quantity}</span></div>}
                    </td>
                    <td className="num">{kwd(i.unit_price)}{Number(i.line_discount) > 0 && <div className="small muted">خصم {kwd(i.line_discount)}</div>}</td>
                    <td className="num">× {i.quantity}</td>
                    <td className="num">{kwd(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="card-pad totals" style={{ maxWidth: 360, marginInlineStart: 'auto' }}>
              <div className="line"><span>المجموع</span><span className="num">{kwd(o.subtotal)}</span></div>
              {Number(o.discount) > 0 && <div className="line"><span>الخصم {o.coupon_code && <span className="num">({o.coupon_code})</span>}</span><span className="num">− {kwd(o.discount)}</span></div>}
              {o.channel === 'web' && <div className="line"><span>التوصيل</span><span className="num">{Number(o.delivery_fee) ? kwd(o.delivery_fee) : 'مجاني'}</span></div>}
              <div className="line grand"><span>الإجمالي</span><span className="num">{kwd(o.total)}</span></div>
              {Number(o.refunded_total) > 0 && <div className="line" style={{ color: 'var(--red)' }}><span>تم استرجاع</span><span className="num">− {kwd(o.refunded_total)}</span></div>}
            </div>
          </Card>

          <Card title="المدفوعات">
            <table className="table">
              <thead><tr><th>الطريقة</th><th>المرجع</th><th>الحالة</th><th>المبلغ</th><th>التاريخ</th></tr></thead>
              <tbody>
                {o.payments.length === 0 && <tr><td colSpan={5} className="muted">لا توجد عمليات دفع بعد</td></tr>}
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{providerLabel[p.provider]}{p.method && p.provider === 'upayments' ? ` · ${paymentMethod[p.method] ?? p.method}` : ''}</td>
                    <td className="num small">{p.track_id ?? p.reference ?? '—'}{p.cash_given && <div className="muted">استلم {kwd(p.cash_given)}</div>}</td>
                    <td><Pill tone={p.status === 'captured' ? 'green' : p.status === 'failed' ? 'red' : p.status === 'refunded' ? 'gray' : 'amber'}>{({ captured: 'ناجح', failed: 'فشل', refunded: 'مسترجع', pending: 'معلق' } as Record<string, string>)[p.status]}</Pill></td>
                    <td className="num">{kwd(p.amount)}</td>
                    <td className="small">{dateTime(p.created_at)}</td>
                  </tr>
                ))}
                {o.refunds.map((r) => (
                  <tr key={`r${r.id}`}>
                    <td>استرجاع · {providerLabel[r.method] ?? r.method}</td>
                    <td className="small">{r.reason ?? '—'}</td>
                    <td><Pill tone="gray">مسترجع</Pill></td>
                    <td className="num" style={{ color: 'var(--red)' }}>− {kwd(r.amount)}</td>
                    <td className="small">{dateTime(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        <div className="stack">
          <Card title="العميل" pad>
            <dl className="dl">
              <dt>الاسم</dt><dd>{o.customer_id ? <Link to={`/customers/${o.customer_id}`}>{o.customer_name ?? 'عميل'}</Link> : o.customer_name ?? 'زائر'}</dd>
              <dt>الهاتف</dt><dd className="num">{o.customer_phone ?? '—'}</dd>
              <dt>البريد</dt><dd className="num" style={{ wordBreak: 'break-all' }}>{o.customer_email ?? '—'}</dd>
            </dl>
          </Card>
          {a && (
            <Card title="عنوان التوصيل" pad>
              <div>{a.governorate}، {a.area}</div>
              <div>قطعة {a.block}، شارع {a.street}{a.avenue ? `، جادة ${a.avenue}` : ''}</div>
              <div>منزل {a.house}{a.floor ? `، الدور ${a.floor}` : ''}{a.flat ? `، شقة ${a.flat}` : ''}</div>
              {a.notes && <div className="muted small" style={{ marginTop: 6 }}>{a.notes}</div>}
            </Card>
          )}
          <Card title="سجل الطلب" pad>
            <ul className="timeline">
              {o.events.map((e) => (
                <li key={e.id}>
                  <div style={{ fontWeight: 500 }}>
                    {eventLabel[e.type] ?? e.type}
                    {e.to_status && e.type !== 'note' && <> ← {orderStatus[e.to_status as OrderStatus]?.label ?? e.to_status}</>}
                  </div>
                  {e.note && <div className="small">{e.note}</div>}
                  <div className="small muted">{dateTime(e.created_at)}{e.admin_name ? ` · ${e.admin_name}` : ''}</div>
                </li>
              ))}
            </ul>
            <form className="stack" style={{ gap: 8, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }}>
              <Textarea placeholder="أضف ملاحظة داخلية" value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 64 }} />
              <Button type="submit" variant="outline" size="sm" loading={addNote.isPending} disabled={!note.trim()}>إضافة ملاحظة</Button>
            </form>
          </Card>
        </div>
      </div>

      {confirm && (
        <ConfirmModal
          title={confirm.label}
          danger={confirm.to === 'cancelled'}
          message={confirm.to === 'cancelled'
            ? `سيُلغى الطلب ${o.number} وتعود الكتب إلى المخزون.${o.payment_status === 'paid' ? ' الطلب مدفوع، لذا استرجع المبلغ للعميل بعد الإلغاء.' : ''}`
            : confirm.to === 'shipped' ? `سيُرسل بريد "طلبك في الطريق" إلى ${o.customer_email ?? 'العميل'}.` : `نقل الطلب ${o.number} إلى "${orderStatus[confirm.to].label}"؟`}
          confirmLabel={confirm.label}
          loading={changeStatus.isPending}
          onConfirm={() => changeStatus.mutate(confirm.to)}
          onClose={() => setConfirm(null)}
        />
      )}
      {refundOpen && <RefundModal order={o} max={refundable} onClose={() => setRefundOpen(false)} onDone={(d) => { refresh(d); setRefundOpen(false); toast('تم إرسال الاسترجاع إلى UPayments'); }} />}
    </>
  );
}

function RefundModal({ order, max, onClose, onDone }: { order: OrderDetail; max: number; onClose: () => void; onDone: (d: OrderDetail) => void }) {
  const [amount, setAmount] = useState(fromFils(max));
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(false);
  const m = useMutation({
    mutationFn: () => api<OrderDetail>(`/admin/orders/${order.id}/refund`, { body: { amount, reason: reason || null, restock } }),
    onSuccess: onDone,
  });
  const fils = toFils(amount);
  const invalid = !(fils > 0 && fils <= max);
  return (
    <Modal title={`استرجاع مبلغ للطلب ${order.number}`} onClose={onClose} footer={<>
      <Button variant="danger" loading={m.isPending} disabled={invalid} onClick={() => m.mutate()}>استرجاع {kwd(amount)}</Button>
      <Button variant="outline" onClick={onClose}>تراجع</Button>
    </>}>
      <p className="muted" style={{ margin: 0 }}>سيُعاد المبلغ إلى وسيلة الدفع الأصلية عبر UPayments. لا يمكن التراجع عن هذه الخطوة.</p>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label="المبلغ (د.ك)" hint={`الحد الأقصى ${kwd(fromFils(max))}`} error={amount && invalid ? 'المبلغ غير صحيح' : undefined}>
        <Input ltr inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <Field label="السبب"><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: نسخة تالفة" /></Field>
      <label className="checkbox"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> أعِد الكتب إلى المخزون (وصلت إلينا)</label>
    </Modal>
  );
}
