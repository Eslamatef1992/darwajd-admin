import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, type Page } from '../api/client';
import type { Coupon } from '../api/types';
import { Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageHeader, Pagination, Pill, Select, SkeletonRows, useToast } from '../components/ui';
import { dateOnly, kwd } from '../lib/format';

const stateLabel = { active: ['فعال', 'green'], scheduled: ['مجدول', 'blue'], expired: ['منتهي', 'gray'], used_up: ['استُنفد', 'amber'], inactive: ['موقوف', 'gray'] } as const;

export function CouponsPage() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Partial<Coupon> | null>(null);
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['coupons', page], queryFn: () => api<Page<Coupon>>('/admin/coupons', { query: { page } }) });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/coupons/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['coupons'] }); setDeleting(null); toast('تم حذف الكوبون'); },
    onError: (e: ApiError) => { toast(e.message, 'error'); setDeleting(null); },
  });
  return (
    <>
      <PageHeader title="الكوبونات" actions={<Button onClick={() => setEditing({ type: 'percent', is_active: true })}>إضافة كوبون</Button>} />
      <Card>
        <table className="table">
          <thead><tr><th>الرمز</th><th>الخصم</th><th>الحد الأدنى</th><th>الاستخدام</th><th>الفترة</th><th>الحالة</th><th /></tr></thead>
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
                    <td className="small">{c.starts_at || c.ends_at ? `${dateOnly(c.starts_at)} ← ${dateOnly(c.ends_at)}` : 'مفتوح'}</td>
                    <td><Pill tone={tone}>{label}</Pill></td>
                    <td style={{ textAlign: 'end' }}>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>تعديل</Button>
                      <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(c)}>حذف</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
        {data?.total === 0 && <Empty title="لا توجد كوبونات">أنشئ كوبوناً لعروض المعارض أو للعملاء الجدد.</Empty>}
        <Pagination page={data} onPage={setPage} />
      </Card>
      {editing && <CouponModal coupon={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title="حذف الكوبون" danger message={`حذف ${deleting.code}؟`} confirmLabel="حذف" loading={del.isPending} onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />}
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
    <Modal title={coupon.id ? 'تعديل كوبون' : 'كوبون جديد'} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!f.code || !f.value} onClick={() => m.mutate()}>حفظ</Button>
      <Button variant="outline" onClick={onClose}>إلغاء</Button>
    </>}>
      {m.error && !Object.keys(errors).length && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label="رمز الكوبون" error={errors.code} hint="أحرف إنجليزية وأرقام"><Input ltr value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} autoFocus /></Field>
      <div className="grid-2">
        <Field label="نوع الخصم"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as 'percent' | 'fixed' })}><option value="percent">نسبة مئوية</option><option value="fixed">مبلغ ثابت (د.ك)</option></Select></Field>
        <Field label={f.type === 'percent' ? 'النسبة %' : 'المبلغ (د.ك)'} error={errors.value}><Input ltr inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>
        <Field label="الحد الأدنى للطلب (د.ك)"><Input ltr inputMode="decimal" value={f.min_order} onChange={(e) => setF({ ...f, min_order: e.target.value })} /></Field>
        <Field label="عدد مرات الاستخدام" hint="فارغ = بلا حد"><Input ltr inputMode="numeric" value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="يبدأ في"><Input type="date" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
        <Field label="ينتهي في" error={errors.ends_at}><Input type="date" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
      </div>
      <label className="checkbox"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> فعال</label>
    </Modal>
  );
}
