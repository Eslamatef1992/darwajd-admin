import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, ApiError, type Page } from '../api/client';
import type { Banner, Book } from '../api/types';
import { ImageUpload } from '../components/ImageUpload';
import { BookCover, Button, Card, ConfirmModal, Empty, Field, Input, Modal, PageHeader, Pill, Select, Switch, Textarea, useToast } from '../components/ui';
import { t } from '../i18n';

const placements = { hero: 'البنر الرئيسي', quote: 'شريط الاقتباس' } as const;

/**
 * Home page banners. The website shows only what is here, so publishing a book never changes them.
 * Hero: the big "book of the week" banner at the top. Quote: the dark quote band further down.
 */
export function BannersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Partial<Banner> | null>(null);
  const [deleting, setDeleting] = useState<Banner | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ['banners'], queryFn: () => api<Banner[]>('/admin/banners') });
  const toggle = useMutation({
    mutationFn: (b: Banner) => api(`/admin/banners/${b.id}`, { method: 'PUT', body: { ...b, active: !Number(b.active) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['banners'] }),
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const del = useMutation({
    mutationFn: (id: number) => api(`/admin/banners/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['banners'] }); setDeleting(null); toast(t('تم حذف البنر')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  return (
    <>
      <PageHeader title={t('البنرات')} sub={t('بنرات الصفحة الرئيسية. يعرض الموقع ما تضعه هنا فقط، ولا يتغير البنر عند نشر كتاب جديد.')}
        actions={<Button onClick={() => setEditing({ placement: 'hero', active: true, sort_order: (data?.length ?? 0) + 1 })}>{t('إضافة بنر')}</Button>} />
      {(['hero', 'quote'] as const).map((p) => {
        const rows = data?.filter((b) => b.placement === p) ?? [];
        return (
          <Card key={p} title={t(placements[p])} actions={<span className="small muted">{p === 'hero' ? t('يظهر أول بنر مفعّل؛ إن لم يوجد يظهر التصميم الافتراضي') : t('يظهر أول شريط مفعّل')}</span>}>
            {!isLoading && rows.length === 0 && <Empty title={t('لا توجد بنرات هنا بعد')} />}
            {rows.length > 0 && (
              <table className="table">
                <thead><tr><th>{t('البنر')}</th><th>{t('الترتيب')}</th><th>{t('الحالة')}</th><th /></tr></thead>
                <tbody>
                  {rows.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="row">
                          <div style={{ width: 40 }}>{b.book_id ? <BookCover src={b.book_cover} title={b.book_title ?? ''} /> : b.image_url ? <img src={b.image_url} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} /> : null}</div>
                          <div>
                            <b>{b.title_ar || b.book_title}</b>
                            <div className="small muted">{b.book_id ? t('كتاب: {0}', b.book_title ?? '') : t('محتوى مخصص')}{b.eyebrow_ar ? ` · ${b.eyebrow_ar}` : ''}</div>
                            {b.book_id && b.book_status !== 'published' && <Pill tone="amber">{t('الكتاب غير منشور، فلن يظهر البنر')}</Pill>}
                          </div>
                        </div>
                      </td>
                      <td className="num">{b.sort_order}</td>
                      <td><Switch checked={!!Number(b.active)} onChange={() => toggle.mutate(b)} label={Number(b.active) ? t('مفعّل') : t('متوقف')} /></td>
                      <td style={{ textAlign: 'end' }}>
                        <Button variant="outline" size="sm" onClick={() => setEditing(b)}>{t('تعديل')}</Button>{' '}
                        <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => setDeleting(b)}>{t('حذف')}</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        );
      })}
      {editing && <BannerModal banner={editing} onClose={() => setEditing(null)} />}
      {deleting && <ConfirmModal title={t('حذف البنر')} danger message={t('حذف هذا البنر من الصفحة الرئيسية؟')} confirmLabel={t('حذف')} loading={del.isPending} onConfirm={() => del.mutate(deleting.id)} onClose={() => setDeleting(null)} />}
    </>
  );
}

function BannerModal({ banner, onClose }: { banner: Partial<Banner>; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    placement: banner.placement ?? 'hero', book_id: banner.book_id ? String(banner.book_id) : '',
    eyebrow_ar: banner.eyebrow_ar ?? '', eyebrow_en: banner.eyebrow_en ?? '', title_ar: banner.title_ar ?? '', title_en: banner.title_en ?? '',
    text_ar: banner.text_ar ?? '', text_en: banner.text_en ?? '', image_url: banner.image_url ?? null,
    button_ar: banner.button_ar ?? '', button_en: banner.button_en ?? '', link_url: banner.link_url ?? '',
    sort_order: String(banner.sort_order ?? 0), active: banner.active === undefined ? true : !!Number(banner.active),
  });
  const [kind, setKind] = useState<'book' | 'custom'>(banner.id && !banner.book_id ? 'custom' : 'book');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const books = useQuery({ queryKey: ['books', 'published-all'], queryFn: () => api<Page<Book>>('/admin/books', { query: { status: 'published', pageSize: 100, sort: 'title' } }) });
  const m = useMutation({
    mutationFn: () => {
      const body = { ...f, book_id: kind === 'book' && f.book_id ? Number(f.book_id) : null, image_url: kind === 'custom' ? f.image_url : null, sort_order: Number(f.sort_order || 0) };
      return banner.id ? api(`/admin/banners/${banner.id}`, { method: 'PUT', body }) : api('/admin/banners', { body });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['banners'] }); onClose(); },
  });
  const ready = kind === 'book' ? !!f.book_id : !!f.title_ar.trim();
  return (
    <Modal wide title={banner.id ? t('تعديل بنر') : t('إضافة بنر')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!ready} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
        <Field label={t('المكان')}>
          <Select value={f.placement} onChange={(e) => set('placement', e.target.value as 'hero' | 'quote')}>
            {(['hero', 'quote'] as const).map((p) => <option key={p} value={p}>{t(placements[p])}</option>)}
          </Select>
        </Field>
        <Field label={t('المحتوى')}>
          <Select value={kind} onChange={(e) => setKind(e.target.value as 'book' | 'custom')}>
            <option value="book">{t('كتاب من المتجر')}</option>
            <option value="custom">{t('عنوان ونص وصورة مخصصة')}</option>
          </Select>
        </Field>
        <Field label={t('الترتيب')}><Input ltr inputMode="numeric" value={f.sort_order} onChange={(e) => set('sort_order', e.target.value.replace(/[^\d-]/g, ''))} /></Field>
      </div>
      {kind === 'book' && (
        <Field label={t('الكتاب *')} hint={t('يُعرض غلافه وسعره وزر الإضافة إلى السلة. العنوان والنص أدناه اختياريان ويحلّان محل عنوان الكتاب ونبذته.')}>
          <Select value={f.book_id} onChange={(e) => set('book_id', e.target.value)}>
            <option value="">{t('— اختر كتاباً منشوراً —')}</option>
            {books.data?.data.map((b) => <option key={b.id} value={b.id}>{b.title_ar}</option>)}
          </Select>
        </Field>
      )}
      <div className="grid-2">
        <Field label={t('السطر الصغير فوق العنوان')}><Input value={f.eyebrow_ar} placeholder={t('إصدار هذا الأسبوع')} onChange={(e) => set('eyebrow_ar', e.target.value)} /></Field>
        <Field label={t('السطر الصغير بالإنجليزية')}><Input ltr value={f.eyebrow_en} placeholder="This week's release" onChange={(e) => set('eyebrow_en', e.target.value)} /></Field>
        <Field label={kind === 'custom' ? t('العنوان *') : t('العنوان')}><Input value={f.title_ar} onChange={(e) => set('title_ar', e.target.value)} /></Field>
        <Field label={t('العنوان بالإنجليزية')}><Input ltr value={f.title_en} onChange={(e) => set('title_en', e.target.value)} /></Field>
        <Field label={t('النص')}><Textarea rows={3} value={f.text_ar} onChange={(e) => set('text_ar', e.target.value)} /></Field>
        <Field label={t('النص بالإنجليزية')}><Textarea rows={3} dir="ltr" value={f.text_en} onChange={(e) => set('text_en', e.target.value)} /></Field>
      </div>
      {kind === 'custom' && (
        <>
          <Field label={t('الصورة')}><ImageUpload value={f.image_url} onChange={(u) => set('image_url', u)} label={t('رفع صورة البنر')} aspect="3 / 4" /></Field>
          <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
            <Field label={t('نص الزر')}><Input value={f.button_ar} placeholder={t('تصفّح الآن')} onChange={(e) => set('button_ar', e.target.value)} /></Field>
            <Field label={t('نص الزر بالإنجليزية')}><Input ltr value={f.button_en} placeholder="Browse now" onChange={(e) => set('button_en', e.target.value)} /></Field>
            <Field label={t('رابط الزر')}><Input ltr value={f.link_url} placeholder="/offers" onChange={(e) => set('link_url', e.target.value)} /></Field>
          </div>
        </>
      )}
      <Switch checked={f.active} onChange={(v) => set('active', v)} label={t('مفعّل في الموقع')} />
    </Modal>
  );
}
