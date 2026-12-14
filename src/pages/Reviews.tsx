import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, type Page } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, ConfirmModal, Empty, Input, PageHeader, Pagination, Pill, Select, SkeletonRows, useToast } from '../components/ui';
import { dateTime } from '../lib/format';
import { loc, t } from '../i18n';

interface AdminReview {
  id: number; book_id: number; book_title: string; book_title_en: string | null; book_slug: string;
  customer_id: number | null; customer_email: string | null; customer_name: string | null;
  name: string; rating: number; body: string | null; status: 'approved' | 'hidden'; created_at: string;
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);

/** Readers' reviews from the website. Editors can hide one; only the admin can delete. Book ratings update at once. */
export function ReviewsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<'' | 'approved' | 'hidden'>('');
  const [rating, setRating] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<AdminReview | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['reviews', status, rating, search, page],
    queryFn: () => api<Page<AdminReview>>('/admin/reviews', { query: { status, rating, search, page } }),
    placeholderData: keepPreviousData,
  });
  const toggle = useMutation({
    mutationFn: (r: AdminReview) => api(`/admin/reviews/${r.id}`, { method: 'PATCH', body: { status: r.status === 'approved' ? 'hidden' : 'approved' } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reviews'] }),
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/reviews/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reviews'] }); setDeleting(null); toast(t('تم حذف الرأي')); },
    onError: (e: ApiError) => { toast(e.message, 'error'); setDeleting(null); },
  });

  return (
    <>
      <PageHeader title={t('آراء القرّاء')} sub={t('تقييم كل كتاب يُحسب من الآراء الظاهرة، ويتحدّث فور الإخفاء أو الحذف')} />
      <Card>
        <div className="tabs" role="tablist">
          {([['', t('الكل')], ['approved', t('ظاهرة')], ['hidden', t('مخفية')]] as const).map(([v, l]) => (
            <button key={v || 'all'} role="tab" aria-selected={status === v} className={`tab ${status === v ? 'active' : ''}`} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>
          ))}
        </div>
        <form className="row" style={{ gap: 12, padding: '12px 0', flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); setSearch(text.trim()); setPage(1); }}>
          <div style={{ flex: '1 1 260px' }}><Input placeholder={t('ابحث باسم الكتاب أو القارئ أو البريد أو النص')} aria-label={t('بحث')} value={text} onChange={(e) => setText(e.target.value)} /></div>
          <div style={{ width: 160 }}>
            <Select aria-label={t('التقييم')} value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }}>
              <option value="">{t('كل التقييمات')}</option>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)}</option>)}
            </Select>
          </div>
          <Button type="submit" variant="outline">{t('بحث')}</Button>
        </form>
        {isLoading ? <SkeletonRows cols={6} /> : (
          <table className="table">
            <thead><tr><th>{t('الكتاب')}</th><th>{t('القارئ')}</th><th>{t('التقييم')}</th><th>{t('الرأي')}</th><th>{t('التاريخ')}</th><th>{t('الحالة')}</th><th /></tr></thead>
            <tbody>
              {data?.data.map((r) => (
                <tr key={r.id}>
                  <td style={{ fontWeight: 500 }}>{loc(r.book_title, r.book_title_en)}</td>
                  <td>
                    <div>{r.name}</div>
                    {r.customer_email && <div className="small muted num">{r.customer_email}</div>}
                  </td>
                  <td style={{ color: '#c99a2e', whiteSpace: 'nowrap', letterSpacing: 1 }} aria-label={t('{0} من 5', r.rating)}>{stars(r.rating)}</td>
                  <td className="small" style={{ maxWidth: 380, whiteSpace: 'pre-wrap' }}>{r.body || '—'}</td>
                  <td className="small" style={{ whiteSpace: 'nowrap' }}>{dateTime(r.created_at)}</td>
                  <td>{r.status === 'approved' ? <Pill tone="green">{t('ظاهر')}</Pill> : <Pill tone="gray">{t('مخفي')}</Pill>}</td>
                  <td style={{ textAlign: 'end', whiteSpace: 'nowrap' }}>
                    <Button variant="ghost" size="sm" loading={toggle.isPending && toggle.variables?.id === r.id} onClick={() => toggle.mutate(r)}>
                      {r.status === 'approved' ? t('إخفاء') : t('إظهار')}
                    </Button>
                    {isAdmin && <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(r)}>{t('حذف')}</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {data?.total === 0 && <Empty title={t('لا توجد آراء')}>{search || rating || status ? t('جرّب بحثاً أو تصفية أخرى.') : t('ستظهر هنا آراء القرّاء من الموقع.')}</Empty>}
        <Pagination page={data} onPage={setPage} />
      </Card>
      {deleting && (
        <ConfirmModal title={t('حذف الرأي')} danger confirmLabel={t('حذف')} loading={del.isPending}
          message={t('حذف رأي {0} في «{1}» نهائياً؟ سيتحدّث تقييم الكتاب.', deleting.name, loc(deleting.book_title, deleting.book_title_en))}
          onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />
      )}
    </>
  );
}
