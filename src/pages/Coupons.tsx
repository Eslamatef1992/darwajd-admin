import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, type Page } from '../api/client';
import type { Coupon } from '../api/types';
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
                    <td className="num" style={{ fontWeight: 600 }}>{c.code}</td>
                    <td className="num">{c.type === 'percent' ? `${Number(c.value)}%` : kwd(c.value)}</td>
                    <td className="num">{Number(c.min_order) ? kwd(c.min_order) : '—'}</td>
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

const toDateInput = (v?: string | null) => (v ? new Date(v).toISOString().slice(0, 10) : '');

function CouponModal({ coupon, onClose }: { coupon: Partial<Coupon>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    code: coupon.code ?? '', type: coupon.type ?? 'percent', value: coupon.value ? String(Number(coupon.value)) : '', min_order: coupon.min_order && Number(coupon.min_order) ? coupon.min_order : '',
    usage_limit: coupon.usage_limit ? String(coupon.usage_limit) : '', starts_at: toDateInput(coupon.starts_at), ends_at: toDateInput(coupon.ends_at), is_active: coupon.is_active !== false && coupon.is_active !== 0,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, min_order: f.min_order || '0', usage_limit: f.usage_limit || null, starts_at: f.starts_at || null, ends_at: f.ends_at || null };
      return coupon.id ? api(`/admin/coupons/${coupon.id}`, { method: 'PUT', body }) : api('/admin/coupons', { body });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['coupons'] }); onClose(); },
    onError: (e: ApiError) => setErrors(e.fieldErrors()),
  });
  return (
    <Modal title={coupon.id ? t('تعديل كوبون') : t('كوبون جديد')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!f.code || !f.value} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && !Object.keys(errors).length && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('رمز الكوبون')} error={errors.code} hint={t('أحرف إنجليزية وأرقام')}><Input ltr value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} autoFocus /></Field>
      <div className="grid-2">
        <Field label={t('نوع الخصم')}><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as 'percent' | 'fixed' })}><option value="percent">{t('نسبة مئوية')}</option><option value="fixed">{t('مبلغ ثابت (د.ك)')}</option></Select></Field>
        <Field label={f.type === 'percent' ? t('النسبة %') : t('المبلغ (د.ك)')} error={errors.value}><Input ltr inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label={t('الحد الأدنى للطلب (د.ك)')}><Input ltr inputMode="decimal" value={f.min_order} onChange={(e) => setF({ ...f, min_order: e.target.value })} /></Field>
        <Field label={t('عدد مرات الاستخدام')} hint={t('فارغ = بلا حد')}><Input ltr inputMode="numeric" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label={t('يبدأ في')}><Input type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
        <Field label={t('ينتهي في')} error={errors.ends_at}><Input type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
      </div>
      <label className="checkbox"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> {t('فعال')}</label>
    </Modal>
  );
}
