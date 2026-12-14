import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { OrderDetail, OrderStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookCover, Button, Card, ConfirmModal, Field, Input, Modal, PageHeader, Pill, Textarea, useToast } from '../components/ui';
import { dateTime, fromFils, kwd, money, orderStatus, paymentMethod, paymentStatus, providerLabel, toFils } from '../lib/format';
import { t } from '../i18n';

/** Next step buttons for web orders (mirrors the API's allowed transitions). */
const nextSteps: Partial<Record<OrderStatus, { to: OrderStatus; label: string }[]>> = {
  paid: [{ to: 'processing', label: t('بدء التجهيز') }, { to: 'shipped', label: t('تسليم للمندوب') }],
  processing: [{ to: 'shipped', label: t('تسليم للمندوب') }],
  shipped: [{ to: 'delivered', label: t('تم التوصيل') }],
};
const cancellable: OrderStatus[] = ['pending_payment', 'payment_failed', 'paid', 'processing'];

const eventLabel: Record<string, string> = { status: t('تغيير الحالة'), payment: t('الدفع'), refund: t('استرجاع مبلغ'), note: t('ملاحظة'), pos_sale: t('بيع في المعرض'), void: t('إلغاء البيع'), return: t('استرجاع كتب') };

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
      toast(d.status === 'shipped' && d.customer_email ? t('تم التحديث وأُرسل بريد الشحن للعميل') : t('تم تحديث حالة الطلب'));
    },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const addNote = useMutation({
    mutationFn: () => api<OrderDetail>(`/admin/orders/${id}/notes`, { body: { note } }),
    onSuccess: (d) => { refresh(d); setNote(''); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });

  if (isLoading) return <div className="skeleton" style={{ height: 400 }} />;
  if (error || !o) return <Card pad><p>{t('تعذر تحميل الطلب.')} <Link to="/orders">{t('العودة للطلبات')}</Link></p></Card>;

  const a = o.shipping_address;
  const refundable = toFils(o.total) - toFils(o.refunded_total);
  const canRefund = user?.role === 'admin' && o.channel === 'web' && refundable > 0 && o.payments.some((p) => p.provider === 'tap' && p.status === 'captured');

  return (
    <>
      <div className="small"><Link to="/orders">{t('الطلبات')}</Link> / <span className="num">{o.number}</span></div>
      <PageHeader
        title={t('طلب {0}', o.number)}
        sub={<span className="row wrap">
          <Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill>
          <Pill tone={paymentStatus[o.payment_status].tone}>{paymentStatus[o.payment_status].label}</Pill>
          {o.channel === 'pos' ? <Pill tone="gray">{t('المعرض')}</Pill> : <Pill tone="blue">{t('الموقع')}</Pill>}
          <span className="muted small">{dateTime(o.created_at)}</span>
        </span>}
        actions={<div className="row wrap">
          {o.channel === 'web' && nextSteps[o.status]?.map((s, i) => (
            <Button key={s.to} variant={i === 0 ? 'primary' : 'outline'} onClick={() => setConfirm(s)}>{s.label}</Button>
          ))}
          {o.invoice_number && <Button variant="outline" onClick={() => window.print()}>{t('طباعة الفاتورة')}</Button>}
          {canRefund && <Button variant="outline" onClick={() => setRefundOpen(true)}>{t('استرجاع مبلغ')}</Button>}
          {o.channel === 'web' && cancellable.includes(o.status) && (
            <Button variant="ghost" style={{ color: 'var(--red)' }} onClick={() => setConfirm({ to: 'cancelled', label: t('إلغاء الطلب') })}>{t('إلغاء الطلب')}</Button>
          )}
        </div>}
      />
      {o.status === 'payment_failed' && <div className="banner red">{t('فشل الدفع عبر Tap. أُرسل للعميل بريد بإعادة المحاولة، والكتب أعيدت للمخزون.')}</div>}
      {o.stock_conflict ? <div className="banner amber">{t('هذا البيع تم دون اتصال وتجاوز المخزون المتاح. راجع جرد هذه الكتب.')}</div> : null}

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <div className="stack">
          <Card title={t('الكتب ({0})', o.items.reduce((s, i) => s + i.quantity, 0))}>
            <table className="table">
              <thead><tr><th /><th>{t('الكتاب')}</th><th>{t('السعر')}</th><th>{t('الكمية')}</th><th>{t('الإجمالي')}</th></tr></thead>
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id}>
                    <td style={{ width: 56 }}><BookCover src={i.cover_url} title={i.title} /></td>
                    <td>
                      {i.book_id ? <Link to={`/books/${i.book_id}`}>{i.title}</Link> : i.title}
                      {i.returned_quantity > 0 && <div className="small" style={{ color: 'var(--red)' }}>{t('مرتجع:')} <span className="num">{i.returned_quantity}</span></div>}
                    </td>
                    <td className="num">{money(i.unit_price, o.currency)}{Number(i.line_discount) > 0 && <div className="small muted">{t('خصم')} {money(i.line_discount, o.currency)}</div>}</td>
                    <td className="num">× {i.quantity}</td>
                    <td className="num">{money(i.line_total, o.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="card-pad totals" style={{ maxWidth: 360, marginInlineStart: 'auto' }}>
              <div className="line"><span>{t('المجموع')}</span><span className="num">{money(o.subtotal, o.currency)}</span></div>
              {Number(o.discount) > 0 && <div className="line"><span>{t('الخصم')} {o.coupon_code && <span className="num">({o.coupon_code})</span>}</span><span className="num">− {money(o.discount, o.currency)}</span></div>}
              {o.channel === 'web' && <div className="line"><span>{t('التوصيل')}</span><span className="num">{Number(o.delivery_fee) ? money(o.delivery_fee, o.currency) : t('مجاني')}</span></div>}
              <div className="line grand"><span>{t('الإجمالي')}</span><span className="num">{money(o.total, o.currency)}</span></div>
              {Number(o.refunded_total) > 0 && <div className="line" style={{ color: 'var(--red)' }}><span>{t('تم استرجاع')}</span><span className="num">− {money(o.refunded_total, o.currency)}</span></div>}
            </div>
          </Card>

          <Card title={t('المدفوعات')}>
            <table className="table">
              <thead><tr><th>{t('الطريقة')}</th><th>{t('المرجع')}</th><th>{t('الحالة')}</th><th>{t('المبلغ')}</th><th>{t('التاريخ')}</th></tr></thead>
              <tbody>
                {o.payments.length === 0 && <tr><td colSpan={5} className="muted">{t('لا توجد عمليات دفع بعد')}</td></tr>}
                {o.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{providerLabel[p.provider]}{p.method && (p.provider === 'tap' || p.provider === 'upayments') ? ` · ${paymentMethod[p.method] ?? p.method}` : ''}</td>
                    <td className="num small">{p.track_id ?? p.reference ?? '—'}{p.cash_given && <div className="muted">{t('استلم')} {money(p.cash_given, o.currency)}</div>}</td>
                    <td><Pill tone={p.status === 'captured' ? 'green' : p.status === 'failed' ? 'red' : p.status === 'refunded' ? 'gray' : 'amber'}>{({ captured: t('ناجح'), failed: t('فشل'), refunded: t('مسترجع'), pending: t('معلق') } as Record<string, string>)[p.status]}</Pill></td>
                    <td className="num">{money(p.amount, o.currency)}</td>
                    <td className="small">{dateTime(p.created_at)}</td>
                  </tr>
                ))}
                {o.refunds.map((r) => (
                  <tr key={`r${r.id}`}>
                    <td>{t('استرجاع ·')} {providerLabel[r.method] ?? r.method}</td>
                    <td className="small">{r.reason ?? '—'}</td>
                    <td><Pill tone="gray">{t('مسترجع')}</Pill></td>
                    <td className="num" style={{ color: 'var(--red)' }}>− {money(r.amount, o.currency)}</td>
                    <td className="small">{dateTime(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>

        <div className="stack">
          <Card title={t('العميل')} pad>
            <dl className="dl">
              <dt>{t('الاسم')}</dt><dd>{o.customer_id ? <Link to={`/customers/${o.customer_id}`}>{o.customer_name ?? t('عميل')}</Link> : o.customer_name ?? t('زائر')}</dd>
              <dt>{t('الهاتف')}</dt><dd className="num">{o.customer_phone ?? '—'}</dd>
              <dt>{t('البريد')}</dt><dd className="num" style={{ wordBreak: 'break-all' }}>{o.customer_email ?? '—'}</dd>
            </dl>
          </Card>
          {a && (
            <Card title={t('عنوان التوصيل')} pad>
              <div>{a.governorate}{t('،')} {a.area}</div>
              <div>{t('قطعة')} {a.block}{t('، شارع')} {a.street}{a.avenue ? t('، جادة {0}', a.avenue) : ''}</div>
              <div>{t('منزل')} {a.house}{a.floor ? t('، الدور {0}', a.floor) : ''}{a.flat ? t('، شقة {0}', a.flat) : ''}</div>
              {a.notes && <div className="muted small" style={{ marginTop: 6 }}>{a.notes}</div>}
            </Card>
          )}
          <Card title={t('سجل الطلب')} pad>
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
              <Textarea placeholder={t('أضف ملاحظة داخلية')} value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 64 }} />
              <Button type="submit" variant="outline" size="sm" loading={addNote.isPending} disabled={!note.trim()}>{t('إضافة ملاحظة')}</Button>
            </form>
          </Card>
        </div>
      </div>

      {confirm && (
        <ConfirmModal
          title={confirm.label}
          danger={confirm.to === 'cancelled'}
          message={confirm.to === 'cancelled'
            ? `سيُلغى الطلب ${o.number} وتعود الكتب إلى المخزون.${o.payment_status === 'paid' ? t(' الطلب مدفوع، لذا استرجع المبلغ للعميل بعد الإلغاء.') : ''}`
            : confirm.to === 'shipped' ? `سيُرسل بريد "طلبك في الطريق" إلى ${o.customer_email ?? t('العميل')}.` : t('نقل الطلب {0} إلى "{1}"؟', o.number, orderStatus[confirm.to].label)}
          confirmLabel={confirm.label}
          loading={changeStatus.isPending}
          onConfirm={() => changeStatus.mutate(confirm.to)}
          onClose={() => setConfirm(null)}
        />
      )}
      {refundOpen && <RefundModal order={o} max={refundable} onClose={() => setRefundOpen(false)} onDone={(d) => { refresh(d); setRefundOpen(false); toast(t('تم إرسال الاسترجاع إلى Tap')); }} />}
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
    <Modal title={t('استرجاع مبلغ للطلب {0}', order.number)} onClose={onClose} footer={<>
      <Button variant="danger" loading={m.isPending} disabled={invalid} onClick={() => m.mutate()}>{t('استرجاع')} {kwd(amount)}</Button>
      <Button variant="outline" onClick={onClose}>{t('تراجع')}</Button>
    </>}>
      <p className="muted" style={{ margin: 0 }}>{t('سيُعاد المبلغ إلى وسيلة الدفع الأصلية عبر Tap. لا يمكن التراجع عن هذه الخطوة.')}</p>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('المبلغ (د.ك)')} hint={t('الحد الأقصى {0}', kwd(fromFils(max)))} error={amount && invalid ? t('المبلغ غير صحيح') : undefined}>
        <Input ltr inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      <Field label={t('السبب')}><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('مثال: نسخة تالفة')} /></Field>
      <label className="checkbox"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> {t('أعِد الكتب إلى المخزون (وصلت إلينا)')}</label>
    </Modal>
  );
}
