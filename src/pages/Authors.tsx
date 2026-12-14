import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type Page } from '../api/client';
import type { Author } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ImageUpload } from '../components/ImageUpload';
import { Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageHeader, Pagination, SkeletonRows, Textarea, useToast } from '../components/ui';
import { useDebounced } from '../lib/useDebounced';
import { t } from '../i18n';

export function AuthorsPage() {
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [editing, setEditing] = useState<Partial<Author> | null>(null);
  const [deleting, setDeleting] = useState<Author | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['authors', page, q], queryFn: () => api<Page<Author>>('/admin/authors', { query: { page, search: q } }), placeholderData: keepPreviousData });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/authors/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['authors'] }); setDeleting(null); toast(t('تم حذف المؤلف')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });

  return (
    <>
      <PageHeader title={t('المؤلفون')} actions={<Button onClick={() => setEditing({})}>{t('إضافة مؤلف')}</Button>} />
      <Card>
        <div className="toolbar"><Input className="search" placeholder={t('ابحث باسم المؤلف')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
        <table className="table">
          <thead><tr><th /><th>{t('الاسم')}</th><th>{t('بالإنجليزية')}</th><th>{t('عدد الكتب')}</th><th /></tr></thead>
          {isLoading ? <SkeletonRows cols={5} /> : (
            <tbody>
              {data?.data.map((a) => (
                <tr key={a.id}>
                  <td style={{ width: 56 }}>{a.photo_url ? <img src={a.photo_url} alt="" width={40} height={40} style={{ borderRadius: 20, objectFit: 'cover' }} /> : <span style={{ width: 40, height: 40, borderRadius: 20, background: 'var(--cream-200)', display: 'grid', placeItems: 'center' }}>{a.name_ar.slice(0, 1)}</span>}</td>
                  <td style={{ fontWeight: 500 }}>{a.name_ar}</td>
                  <td className="num">{a.name_en ?? '—'}</td>
                  <td><Link to={`/books?search=${encodeURIComponent(a.name_ar)}`} className="num">{a.book_count}</Link></td>
                  <td style={{ textAlign: 'end' }}>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>{t('تعديل')}</Button>
                    {can() && <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(a)}>{t('حذف')}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          )}
        </table>
        {data?.total === 0 && <Empty title={q ? t('لا نتائج') : t('لا يوجد مؤلفون بعد')} />}
        <Pagination page={data} onPage={setPage} />
      </Card>
      {editing && <AuthorModal author={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title={t('حذف المؤلف')} danger message={t('حذف {0}؟ ستبقى كتبه بدون مؤلف.', deleting.name_ar)} confirmLabel={t('حذف')} loading={del.isPending} onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

function AuthorModal({ author, onClose }: { author: Partial<Author>; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState({ name_ar: author.name_ar ?? '', name_en: author.name_en ?? '', bio: author.bio ?? '', photo_url: author.photo_url ?? null });
  const m = useMutation({
    mutationFn: () => author.id ? api(`/admin/authors/${author.id}`, { method: 'PUT', body: f }) : api('/admin/authors', { body: f }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['authors'] }); toast(t('تم الحفظ')); onClose(); },
  });
  return (
    <Modal title={author.id ? t('تعديل مؤلف') : t('إضافة مؤلف')} onClose={onClose} wide footer={<>
      <Button loading={m.isPending} disabled={!f.name_ar.trim()} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr' }}>
        <ImageUpload value={f.photo_url} onChange={(u) => setF({ ...f, photo_url: u })} label={t('صورة المؤلف')} aspect="1 / 1" />
        <div className="stack">
          <Field label={t('الاسم بالعربية *')}><Input value={f.name_ar} onChange={(e) => setF({ ...f, name_ar: e.target.value })} autoFocus /></Field>
          <Field label={t('الاسم بالإنجليزية')}><Input ltr value={f.name_en} onChange={(e) => setF({ ...f, name_en: e.target.value })} /></Field>
          <Field label={t('نبذة')}><Textarea rows={5} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
        </div>
      </div>
    </Modal>
  );
}
