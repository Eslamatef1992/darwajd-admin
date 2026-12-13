import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Category, ShelfColor } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageHeader, Select, useToast } from '../components/ui';
import { shelfLabel } from '../lib/format';
import { t } from '../i18n';

export function CategoriesPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const { data } = useQuery({ queryKey: ['categories'], queryFn: () => api<{ data: Category[] }>('/admin/categories') });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); setDeleting(null); toast(t('تم حذف الرف')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  return (
    <>
      <PageHeader title={t('الرفوف')} sub={t('تصنيفات الكتب في الموقع، بألوان الرفوف الأربعة')} actions={<Button onClick={() => setEditing({ shelf_color: 'novels', sort_order: (data?.data.length ?? 0) + 1 })}>{t('إضافة رف')}</Button>} />
      <div className="grid-4">
        {data?.data.map((c) => (
          <div key={c.id} className="card" style={{ overflow: 'hidden' }}>
            <div style={{ height: 72, background: c.banner_url ? `center / cover url("${c.banner_url}")` : `var(--shelf-${c.shelf_color})`, display: 'flex', alignItems: 'flex-end', padding: 12 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: 26, color: 'var(--cream-200)' }}>{c.name_ar}</span>
            </div>
            <div className="card-pad stack" style={{ gap: 6, padding: 16 }}>
              <div className="row small muted"><span className="num">{c.name_en}</span><span className="spacer" />{t('ترتيب')} <span className="num">{c.sort_order}</span></div>
              <Link to={`/books?category_id=${c.id}`}><span className="num">{c.book_count}</span> {t('كتاب')}</Link>
              <div className="row">
                <Button variant="outline" size="sm" onClick={() => setEditing(c)}>{t('تعديل')}</Button>
                {can() && <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(c)}>{t('حذف')}</Button>}
              </div>
            </div>
          </div>
        ))}
      </div>
      {data?.data.length === 0 && <Card><Empty title={t('لا توجد رفوف بعد')} /></Card>}
      {editing && <CategoryModal cat={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title={t('حذف الرف')} danger message={t('حذف رف {0}؟ ستبقى كتبه بدون رف.', deleting.name_ar)} confirmLabel={t('حذف')} loading={del.isPending} onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

function CategoryModal({ cat, onClose }: { cat: Partial<Category>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name_ar: cat.name_ar ?? '', name_en: cat.name_en ?? '', shelf_color: cat.shelf_color ?? 'novels', sort_order: String(cat.sort_order ?? 0), banner_url: cat.banner_url ?? null });
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, sort_order: Number(f.sort_order) };
      return cat.id ? api(`/admin/categories/${cat.id}`, { method: 'PUT', body }) : api('/admin/categories', { body });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['categories'] }); onClose(); },
  });
  return (
    <Modal title={cat.id ? t('تعديل رف') : t('إضافة رف')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!f.name_ar.trim()} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('الاسم بالعربية *')}><Input value={f.name_ar} onChange={(e) => setF({ ...f, name_ar: e.target.value })} autoFocus /></Field>
      <Field label={t('الاسم بالإنجليزية')}><Input ltr value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} /></Field>
      <div className="grid-2">
        <Field label={t('لون الرف')}>
          <Select value={f.shelf_color} onChange={(e) => setF({ ...f, shelf_color: e.target.value as ShelfColor })}>
            {(Object.keys(shelfLabel) as ShelfColor[]).map((k) => <option key={k} value={k}>{shelfLabel[k]}</option>)}
          </Select>
        </Field>
        <Field label={t('الترتيب')}><Input ltr inputMode="numeric" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value.replace(/[^\d-]/g, '') })} /></Field>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: `var(--shelf-${f.shelf_color})` }} />
    </Modal>
  );
}
