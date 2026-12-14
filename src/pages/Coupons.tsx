import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, type Page } from '../api/client';
import type { Coupon, CouponTier } from '../api/types';
import { Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageHeader, Pagination, Pill, Select, SkeletonRows, useToast } from '../components/ui';
import { dateOnly, kwd } from '../lib/format';
import { t } from '../i18n';

const stateLabel = { active: [t('فعال'), 'green'], scheduled: [t('مجدول'), 'blue'], expired: [t('منتهي'), 'gray'], used_up: [t('استُنفد'), 'amber'], inactive: [t('موقوف'), 'gray'] } as const;

export function CouponsPage() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Partial<Coupon> | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['coupons', page], queryFn: () => api<Page<Coupon>>('/admin/coupons', { query: { page } }) });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/coupons/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['coupons'] }); setDeleting(null); toast(t('تم حذف الكوبون')); },
    onError: (e: ApiError) => { toast(e.message, 'error'); setDeleting(null); },
  });
  return (
    <>
      <PageHeader title={t('الكوبونات')} actions={<Button onClick={() => setEditing({ type: 'percent', is_active: true })}>{t('إضافة كوبون')}</Button>} />
      <Card>
        <table className="table">
          <thead><tr><th>{t('الرمز')}</th><th>{t('الخصم')}</th><th>{t('الحد الأدنى')}</th><th>{t('الاستخدام')}</th><th>{t('الفترة')}</th><th>{t('الحالة')}</th><th /></tr></thead>
          {isLoading ? <SkeletonRows cols={7} /> : (
            <tbody>
              {data?.data.map((c) => {
                const [label, tone] = stateLabel[c.state ?? 'active'];
                return (
                  <tr key={c.id}>
                    <td><span className="num" style={{ fontWeight: 600 }}>{c.code}</span>{c.audience === 'new_customers' && <> <Pill tone="blue">{t('عملاء جدد')}</Pill></>}{c.audience === 'reviewers' && <> <Pill tone="amber">{t('المراجعون')}</Pill></>}</td>
                    {c.tiers?.length ? (
                      <td colSpan={2} className="small">
                        {c.tiers.map((tr, i) => <div key={i}>{t('{0} عند {1}', `\u2068${amount(c.type, tr.value)}\u2069`, kwd(tr.min_order))}</div>)}
                      </td>
                    ) : (<>
                      <td className="num">{amount(c.type, c.value)}</td>
                      <td className="num">{Number(c.min_order) ? kwd(c.min_order) : '—'}</td>
                    </>)}
                    <td className="num">{c.used_count}{c.usage_limit ? ` / ${c.usage_limit}` : ''}</td>
                    <td className="small">{c.starts_at || c.ends_at ? `${dateOnly(c.starts_at)} ← ${dateOnly(c.ends_at)}` : t('مفتوح')}</td>
                    <td><Pill tone={tone}>{label}</Pill></td>
                    <td style={{ textAlign: 'end' }}>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>{t('تعديل')}</Button>
                      <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(c)}>{t('حذف')}</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
        {data?.total === 0 && <Empty title={t('لا توجد كوبونات')}>{t('أنشئ كوبوناً لعروض المعارض أو للعملاء الجدد.')}</Empty>}
        <Pagination page={data} onPage={setPage} />
      </Card>
      {editing && <CouponModal coupon={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title={t('حذف الكوبون')} danger message={t('حذف {0}؟', deleting.code)} confirmLabel={t('حذف')} loading={del.isPending} onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

const amount = (type: Coupon['type'], v: string) => (type === 'percent' ? `${Number(v)}%` : kwd(v));
const plain = (v: string) => String(Number(v));

type Audience = NonNullable<Coupon['audience']>;
const audienceHint: Record<Audience, string | undefined> = {
  all: undefined,
  new_customers: t('يُرسل الكود في رسالة الترحيب لكل من يسجّل حساباً جديداً، ويُستخدم لأول طلب فقط وبعد تسجيل الدخول.'),
  reviewers: t('يُرسل الكود بالبريد لكل عميل يكتب رأياً في كتاب، مرة واحدة لكل عميل. يستخدمه هو فقط ومرة واحدة. ما دام فعالاً يحل محل خصم 5% التلقائي للمراجعات.'),
};

const toDateInput = (v?: string | null) => (v ? new Date(v).toISOString().slice(0, 10) : '');

function CouponModal({ coupon, onClose }: { coupon: Partial<Coupon>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    code: coupon.code ?? '', type: coupon.type ?? 'percent', value: coupon.value ? String(Number(coupon.value)) : '', min_order: coupon.min_order && Number(coupon.min_order) ? coupon.min_order : '',
    usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : '', starts_at: toDateInput(coupon.starts_at), ends_at: toDateInput(coupon.ends_at), is_active: coupon.is_active !== false && coupon.is_active !== 0,
    audience: (coupon.audience ?? 'all') as Audience,
  });
  const [tiered, setTiered] = useState(!!coupon.tiers?.length);
  const [tiers, setTiers] = useState<CouponTier[]>(
    coupon.tiers?.length ? coupon.tiers.map((x) => ({ min_order: plain(x.min_order), value: plain(x.value) })) : [{ min_order: '', value: '' }, { min_order: '', value: '' }],
  );
  const setTier = (i: number, patch: Partial<CouponTier>) => setTiers(tiers.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const filledTiers = tiers.filter((x) => x.min_order && x.value);
  const canSave = !!f.code && (tiered ? filledTiers.length >= 2 : !!f.value);
  const m = useMutation({
    mutationFn: () => {
      const base = { ...f, usage_limit: f.usage_limit || null, starts_at: f.starts_at || null, ends_at: f.ends_at || null };
      const body = tiered
        ? { ...base, value: filledTiers[0].value, min_order: filledTiers[0].min_order, tiers: filledTiers }
        : { ...base, min_order: f.min_order || '0', tiers: null };
      return coupon.id ? api(`/admin/coupons/${coupon.id}`, { method: 'PUT', body }) : api('/admin/coupons', { body });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['coupons'] }); onClose(); },
    onError: (e: ApiError) => setErrors(e.fieldErrors()),
  });
  return (
    <Modal title={coupon.id ? t('تعديل كوبون') : t('كوبون جديد')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!canSave} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && !Object.keys(errors).length && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('رمز الكوبون')} error={errors.code} hint={t('أحرف إنجليزية وأرقام')}><Input ltr value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} autoFocus /></Field>
      <Field label={t('من يستخدمه')} hint={audienceHint[f.audience]}>
        <Select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value as Audience })}>
          <option value="all">{t('كل العملاء')}</option>
          <option value="new_customers">{t('العملاء الجدد (يُرسل عند التسجيل)')}</option>
          <option value="reviewers">{t('المراجعون (يُرسل بعد كتابة رأي)')}</option>
        </Select>
      </Field>
      <div className="grid-2">
        <Field label={t('نوع الخصم')}><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as 'percent' | 'fixed' })}><option value="percent">{t('نسبة مئوية')}</option><option value="fixed">{t('مبلغ ثابت (د.ك)')}</option></Select></Field>
        {!tiered && <Field label={f.type === 'percent' ? t('النسبة %') : t('المبلغ (د.ك)')} error={errors.value}><Input ltr inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>}
      </div>
      <label className="checkbox" style={{ marginBottom: 12 }}><input type="checkbox" checked={tiered} onChange={(e) => setTiered(e.target.checked)} /> {t('خصم حسب قيمة الطلب (شرائح)')}</label>
      {tiered && (
        <div style={{ marginBottom: 16 }}>
          <p className="small muted" style={{ margin: '0 0 8px' }}>{t('تُطبَّق أعلى شريحة يصل إليها مجموع الطلب.')}</p>
          {tiers.map((tr, i) => (
            <div key={i} className="grid-2" style={{ gridTemplateColumns: '1fr 1fr auto', alignItems: 'end', marginBottom: 10 }}>
              <Field label={i === 0 ? t('عند طلب من (د.ك)') : undefined}><Input ltr inputMode="decimal" placeholder={i === 0 ? '25' : '35'} value={tr.min_order} onChange={(e) => setTier(i, { min_order: e.target.value })} /></Field>
              <Field label={i === 0 ? (f.type === 'percent' ? t('النسبة %') : t('المبلغ (د.ك)')) : undefined}><Input ltr inputMode="decimal" placeholder={i === 0 ? '5' : '10'} value={tr.value} onChange={(e) => setTier(i, { value: e.target.value })} /></Field>
              <Field><Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} disabled={tiers.length <= 2} onClick={() => setTiers(tiers.filter((_, j) => j !== i))} aria-label={t('حذف')}>✕</Button></Field>
            </div>
          ))}
          {errors.tiers && <div className="small" style={{ color: 'var(--red)', marginBottom: 8 }}>{errors.tiers}</div>}
          {tiers.length < 10 && <Button variant="outline" size="sm" onClick={() => setTiers([...tiers, { min_order: '', value: '' }])}>{t('إضافة شريحة')}</Button>}
        </div>
      )}
      <div className="grid-2">
        {!tiered && <Field label={t('الحد الأدنى للطلب (د.ك)')}><Input ltr inputMode="decimal" value={f.min_order} onChange={(e) => setF({ ...f, min_order: e.target.value })} /></Field>}
        <Field label={t('عدد مرات الاستخدام')} hint={t('فارغ = بلا حد')}><Input ltr inputMode="numeric" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value.replace(/\D/g, '') })} /></Field>
        {tiered && <div />}
        <Field label={t('يبدأ في')}><Input type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
        <Field label={t('ينتهي في')} error={errors.ends_at}><Input type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
      </div>
      <label className="checkbox"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> {t('فعال')}</label>
    </Modal>
  );
}
