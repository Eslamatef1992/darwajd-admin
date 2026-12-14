import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, type Page } from '../api/client';
import type { Author, Book, Category, StockMovement } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ImageUpload } from '../components/ImageUpload';
import { Button, Card, ConfirmModal, Field, Input, Modal, PageHeader, Pagination, Pill, Select, Switch, Textarea, useToast } from '../components/ui';
import { dateTime, stockReason, toFils } from '../lib/format';
import { StockPill } from './Books';
import { t } from '../i18n';

type Form = {
  title_ar: string; title_en: string; author_id: string; category_id: string; isbn: string; price: string; sale_price: string;
  stock: string; low_stock_threshold: string; cover_url: string | null; format: string; pages: string; description: string; status: 'draft' | 'published';
  is_bestseller: boolean; is_new_arrival: boolean; is_offer: boolean;
  price_sar: string; price_aed: string; price_qar: string; price_bhd: string; price_omr: string;
  sale_price_sar: string; sale_price_aed: string; sale_price_qar: string; sale_price_bhd: string; sale_price_omr: string;
} & Extras;

/** Book page extras (design 02.3): edition card, two sample pages and the quote banner. */
const noExtras = {
  published_year: '', publisher: '', edition: '', dimensions: '', language: '', tags: '',
  quote_ar: '', quote_en: '', quote_image_url: null as string | null, sample_page_1_url: null as string | null, sample_page_2_url: null as string | null,
};
type Extras = typeof noExtras;

/** GCC prices the admin can set per book (Kuwait is the main KWD price). Empty = converted with the currency rates. */
const countryPrices = [
  { key: 'price_sar', sale: 'sale_price_sar', label: 'السعودية', unit: 'ر.س', ph: '0.00' },
  { key: 'price_qar', sale: 'sale_price_qar', label: 'قطر', unit: 'ر.ق', ph: '0.00' },
  { key: 'price_aed', sale: 'sale_price_aed', label: 'الإمارات', unit: 'د.إ', ph: '0.00' },
  { key: 'price_bhd', sale: 'sale_price_bhd', label: 'البحرين', unit: 'د.ب', ph: '0.000' },
  { key: 'price_omr', sale: 'sale_price_omr', label: 'عُمان', unit: 'ر.ع', ph: '0.000' },
] as const;
const noPrices = {
  price_sar: '', price_aed: '', price_qar: '', price_bhd: '', price_omr: '',
  sale_price_sar: '', sale_price_aed: '', sale_price_qar: '', sale_price_bhd: '', sale_price_omr: '',
};
type CountryKey = keyof typeof noPrices;
const trimZeros = (v: string | null | undefined) => (v ? String(Number(v)) : '');
const empty: Form = { title_ar: '', title_en: '', author_id: '', category_id: '', isbn: '', price: '', sale_price: '', stock: '0', low_stock_threshold: '5', cover_url: null, format: t('غلاف ورقي'), pages: '', description: '', status: 'draft', is_bestseller: false, is_new_arrival: false, is_offer: false, ...noPrices, ...noExtras, language: 'العربية' };

export function BookFormPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { can, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [stockOpen, setStockOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const book = useQuery({ queryKey: ['book', id], queryFn: () => api<Book>(`/admin/books/${id}`), enabled: !isNew });
  const authors = useQuery({ queryKey: ['authors', 'all'], queryFn: () => api<Page<Author>>('/admin/authors', { query: { pageSize: 100 } }) });
  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api<{ data: Category[] }>('/admin/categories') });

  useEffect(() => {
    const b = book.data;
    if (!b) return;
    setForm({
      title_ar: b.title_ar, title_en: b.title_en ?? '', author_id: b.author_id ? String(b.author_id) : '', category_id: b.category_id ? String(b.category_id) : '',
      isbn: b.isbn ?? '', price: b.price, sale_price: b.sale_price ?? '', stock: String(b.stock), low_stock_threshold: String(b.low_stock_threshold),
      cover_url: b.cover_url, format: b.format ?? '', pages: b.pages ? String(b.pages) : '', description: b.description ?? '', status: b.status,
      is_bestseller: !!Number(b.is_bestseller ?? 0), is_new_arrival: !!Number(b.is_new_arrival ?? 0), is_offer: !!Number(b.is_offer ?? 0),
      ...(Object.fromEntries(Object.keys(noPrices).map((k) => [k, trimZeros((b as unknown as Record<string, string | null>)[k])])) as typeof noPrices),
      published_year: b.published_year ? String(b.published_year) : '', publisher: b.publisher ?? '', edition: b.edition ?? '', dimensions: b.dimensions ?? '',
      language: b.language ?? '', tags: b.tags ?? '', quote_ar: b.quote_ar ?? '', quote_en: b.quote_en ?? '', quote_image_url: b.quote_image_url ?? null,
      sample_page_1_url: b.sample_page_1_url ?? null, sample_page_2_url: b.sample_page_2_url ?? null,
    });
  }, [book.data]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const { stock, ...all } = form;
      const rest = Object.fromEntries(Object.entries(all).filter(([k]) => !(k in noPrices)));
      const country = Object.fromEntries(Object.keys(noPrices).map((k) => [k, form[k as CountryKey]]));
      const body = {
        ...rest,
        // Only the admin may change GCC prices (the API ignores them from other roles too).
        ...(isAdmin ? country : {}),
        author_id: form.author_id ? Number(form.author_id) : null,
        category_id: form.category_id ? Number(form.category_id) : null,
        pages: form.pages ? Number(form.pages) : null,
        published_year: form.published_year ? Number(form.published_year) : null,
        // Stock is only set on create; later changes go through the stock adjustment.
        ...(isNew ? { stock: Number(stock || 0) } : {}),
      };
      return isNew ? api<Book>('/admin/books', { body }) : api<Book>(`/admin/books/${id}`, { method: 'PUT', body });
    },
    onSuccess: (b) => {
      qc.invalidateQueries({ queryKey: ['books'] });
      qc.invalidateQueries({ queryKey: ['book', String(b.id)] });
      toast(isNew ? t('تمت إضافة الكتاب') : t('تم حفظ التغييرات'));
      if (isNew) nav(`/books/${b.id}`, { replace: true });
    },
    onError: (e: ApiError) => {
      setErrors(e.fieldErrors());
      toast(e.message, 'error');
    },
  });

  const remove = useMutation({
    mutationFn: () => api<{ archived?: boolean } | undefined>(`/admin/books/${id}`, { method: 'DELETE' }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['books'] });
      toast(r?.archived ? t('للكتاب مبيعات سابقة، فتم تحويله إلى مسودة بدلاً من حذفه') : t('تم حذف الكتاب'));
      nav('/books');
    },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.title_ar.trim()) errs.title_ar = t('العنوان مطلوب');
    if (!(toFils(form.price) > 0)) errs.price = t('أدخل سعراً صحيحاً');
    if (form.sale_price && toFils(form.sale_price) >= toFils(form.price)) errs.sale_price = t('سعر الخصم يجب أن يكون أقل من السعر');
    for (const c of countryPrices) {
      if (!form[c.sale]) continue;
      if (!form[c.key]) errs[c.sale] = t('أدخل السعر أولاً');
      else if (toFils(form[c.sale]) >= toFils(form[c.key])) errs[c.sale] = t('سعر الخصم يجب أن يكون أقل من السعر');
    }
    setErrors(errs);
    if (!Object.keys(errs).length) save.mutate();
  }

  if (!isNew && book.isLoading) return <div className="skeleton" style={{ height: 480 }} />;
  if (!isNew && book.error) return <Card pad>{t('لم يُعثر على الكتاب.')} <Link to="/books">{t('العودة')}</Link></Card>;
  const b = book.data;

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 24 }}>
      <div className="small"><Link to="/books">{t('الكتب')}</Link> / {isNew ? t('كتاب جديد') : form.title_ar}</div>
      <PageHeader
        title={isNew ? t('إضافة كتاب') : form.title_ar || t('تعديل كتاب')}
        sub={b && <span className="row"><StockPill stock={b.stock} threshold={b.low_stock_threshold} />{b.status === 'published' ? <Pill tone="green">{t('منشور')}</Pill> : <Pill tone="gray">{t('مسودة')}</Pill>}</span>}
        actions={<div className="row">
          {!isNew && can() && <Button type="button" variant="ghost" style={{ color: 'var(--red)' }} onClick={() => setDeleteOpen(true)}>{t('حذف')}</Button>}
          <Button type="button" variant="outline" onClick={() => nav('/books')}>{t('إلغاء')}</Button>
          <Button type="submit" loading={save.isPending}>{isNew ? t('إضافة الكتاب') : t('حفظ')}</Button>
        </div>}
      />
      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'start' }}>
        <div className="stack">
          <Card title={t('بيانات الكتاب')} pad>
            <div className="stack">
              <div className="grid-2">
                <Field label={t('العنوان بالعربية *')} error={errors.title_ar}><Input value={form.title_ar} invalid={!!errors.title_ar} onChange={(e) => set('title_ar', e.target.value)} /></Field>
                <Field label={t('العنوان بالإنجليزية')}><Input ltr value={form.title_en} onChange={(e) => set('title_en', e.target.value)} /></Field>
              </div>
              <div className="grid-2">
                <Field label={t('المؤلف')} hint={<Link to="/authors">{t('إدارة المؤلفين')}</Link>}>
                  <Select value={form.author_id} onChange={(e) => set('author_id', e.target.value)}>
                    <option value="">{t('— بدون —')}</option>
                    {authors.data?.data.map((a) => <option key={a.id} value={a.id}>{a.name_ar}</option>)}
                  </Select>
                </Field>
                <Field label={t('الرف')}>
                  <Select value={form.category_id} onChange={(e) => set('category_id', e.target.value)}>
                    <option value="">{t('— بدون —')}</option>
                    {cats.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
                  </Select>
                </Field>
              </div>
              <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                <Field label="ISBN" error={errors.isbn} hint={t('يُستخدم لمسح الباركود في نقطة البيع')}><Input ltr value={form.isbn} invalid={!!errors.isbn} onChange={(e) => set('isbn', e.target.value)} /></Field>
                <Field label={t('نوع الغلاف')}><Input value={form.format} onChange={(e) => set('format', e.target.value)} /></Field>
                <Field label={t('عدد الصفحات')}><Input ltr inputMode="numeric" value={form.pages} onChange={(e) => set('pages', e.target.value.replace(/\D/g, ''))} /></Field>
              </div>
              <Field label={t('نبذة عن الكتاب')}><Textarea rows={5} value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
            </div>
          </Card>
          <Card title={t('بطاقة الطبعة')} pad>
            <div className="stack">
              <div className="grid-3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                <Field label={t('الناشر')}><Input value={form.publisher} placeholder={t('وجد للنشر')} onChange={(e) => set('publisher', e.target.value)} /></Field>
                <Field label={t('الطبعة')}><Input value={form.edition} placeholder={t('الأولى')} onChange={(e) => set('edition', e.target.value)} /></Field>
                <Field label={t('سنة النشر')} error={errors.published_year}><Input ltr inputMode="numeric" placeholder="2026" value={form.published_year} onChange={(e) => set('published_year', e.target.value.replace(/\D/g, '').slice(0, 4))} /></Field>
              </div>
              <div className="grid-2">
                <Field label={t('المقاس')}><Input value={form.dimensions} placeholder={t('14 × 21 سم')} onChange={(e) => set('dimensions', e.target.value)} /></Field>
                <Field label={t('اللغة')}><Input value={form.language} onChange={(e) => set('language', e.target.value)} /></Field>
              </div>
              <Field label={t('الوسوم')} hint={t('افصل بينها بفاصلة، مثل: أدب كويتي، قراءة هادئة، هدية')}><Input value={form.tags} onChange={(e) => set('tags', e.target.value)} /></Field>
            </div>
          </Card>
          <Card title={t('بنر «سطر من الكتاب»')} pad>
            <p className="small muted" style={{ marginTop: 0 }}>{t('الشريط الداكن في صفحة الكتاب: اقتباس من الكتاب وزر «اقرأ أول صفحة». يظهر عند كتابة اقتباس أو رفع صفحة.')}</p>
            <div className="stack">
              <Field label={t('الاقتباس بالعربية')}><Textarea rows={3} value={form.quote_ar} onChange={(e) => set('quote_ar', e.target.value)} placeholder={t('سطر قصير من الكتاب')} /></Field>
              <Field label={t('الاقتباس بالإنجليزية')}><Textarea rows={2} dir="ltr" value={form.quote_en} onChange={(e) => set('quote_en', e.target.value)} /></Field>
              <Field label={t('صورة البنر')} hint={t('اختياري. بدونها تظهر صورة الغلاف مائلة كما في التصميم.')}>
                <div style={{ maxWidth: 240 }}><ImageUpload value={form.quote_image_url} onChange={(u) => set('quote_image_url', u)} label={t('رفع صورة البنر')} /></div>
              </Field>
            </div>
          </Card>
          <Card title={t('السعر والمخزون')} pad>
            <div className="grid-2">
              <Field label={t('السعر (د.ك) *')} error={errors.price}><Input ltr inputMode="decimal" placeholder="0.000" value={form.price} invalid={!!errors.price} onChange={(e) => set('price', e.target.value)} /></Field>
              <Field label={t('سعر بعد الخصم (د.ك)')} error={errors.sale_price} hint={t('اتركه فارغاً إن لم يوجد خصم')}><Input ltr inputMode="decimal" placeholder="0.000" value={form.sale_price} invalid={!!errors.sale_price} onChange={(e) => set('sale_price', e.target.value)} /></Field>
              {isNew ? (
                <Field label={t('الكمية الافتتاحية')}><Input ltr inputMode="numeric" value={form.stock} onChange={(e) => set('stock', e.target.value.replace(/\D/g, ''))} /></Field>
              ) : (
                <Field label={t('المخزون الحالي')}>
                  <div className="row"><span className="num" style={{ fontSize: 20, fontWeight: 600 }}>{b?.stock}</span><Button type="button" variant="outline" size="sm" onClick={() => setStockOpen(true)}>{t('تعديل المخزون')}</Button></div>
                </Field>
              )}
              <Field label={t('تنبيه عند انخفاض المخزون إلى')}><Input ltr inputMode="numeric" value={form.low_stock_threshold} onChange={(e) => set('low_stock_threshold', e.target.value.replace(/\D/g, ''))} /></Field>
            </div>
          </Card>
          {isAdmin && (
            <Card title={t('أسعار دول الخليج')} pad>
              <p className="small muted" style={{ marginTop: 0 }}>{t('سعر الكتاب وسعره بعد الخصم بعملة كل دولة كما يظهر للزائر. اترك السعر فارغاً ليُحسب من سعر الكويت بسعر الصرف في الإعدادات.')}</p>
              <table className="table country-prices">
                <thead><tr><th>{t('الدولة')}</th><th>{t('السعر')}</th><th>{t('سعر بعد الخصم')}</th></tr></thead>
                <tbody>
                  <tr>
                    <td>{t('الكويت')} <span className="muted small">({t('د.ك')})</span></td>
                    <td><Input ltr inputMode="decimal" placeholder="0.000" value={form.price} invalid={!!errors.price} onChange={(e) => set('price', e.target.value)} aria-label={t('السعر (د.ك) *')} /></td>
                    <td><Input ltr inputMode="decimal" placeholder="0.000" value={form.sale_price} invalid={!!errors.sale_price} onChange={(e) => set('sale_price', e.target.value)} aria-label={t('سعر بعد الخصم (د.ك)')} />{errors.sale_price && <div className="field-error small">{errors.sale_price}</div>}</td>
                  </tr>
                  {countryPrices.map((c) => (
                    <tr key={c.key}>
                      <td>{t(c.label)} <span className="muted small">({t(c.unit)})</span></td>
                      <td><Input ltr inputMode="decimal" placeholder={c.ph} value={form[c.key]} invalid={!!errors[c.key]} onChange={(e) => set(c.key, e.target.value.replace(/[^\d.]/g, ''))} aria-label={`${t(c.label)} ${t('السعر')}`} />{errors[c.key] && <div className="field-error small">{errors[c.key]}</div>}</td>
                      <td><Input ltr inputMode="decimal" placeholder={t('بدون خصم')} value={form[c.sale]} invalid={!!errors[c.sale]} onChange={(e) => set(c.sale, e.target.value.replace(/[^\d.]/g, ''))} aria-label={`${t(c.label)} ${t('سعر بعد الخصم')}`} />{errors[c.sale] && <div className="field-error small">{errors[c.sale]}</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="small muted" style={{ marginBottom: 0 }}>{t('اترك سعر الخصم فارغاً إن لم يوجد خصم في تلك الدولة.')}</p>
            </Card>
          )}
          {!isNew && <StockHistory bookId={Number(id)} />}
        </div>
        <div className="stack">
          <Card title={t('النشر')} pad>
            <div className="stack" style={{ gap: 8 }}>
              <label className="checkbox"><input type="radio" name="status" checked={form.status === 'published'} onChange={() => set('status', 'published')} /> {t('منشور في الموقع')}</label>
              <label className="checkbox"><input type="radio" name="status" checked={form.status === 'draft'} onChange={() => set('status', 'draft')} /> {t('مسودة (مخفي)')}</label>
            </div>
          </Card>
          <Card title={t('أقسام الموقع')} pad>
            <div className="stack" style={{ gap: 12 }}>
              <Switch checked={form.is_bestseller} onChange={(v) => set('is_bestseller', v)} label={t('الأكثر مبيعاً')} />
              <Switch checked={form.is_new_arrival} onChange={(v) => set('is_new_arrival', v)} label={t('وصل حديثاً')} />
              <Switch checked={form.is_offer} onChange={(v) => set('is_offer', v)} label={t('العروض')} />
              <div className="small muted">{t('يظهر الكتاب في هذه الأقسام في الصفحة الرئيسية وصفحاتها. لا يغيّر نشر كتاب البنر الرئيسي؛ البنرات من صفحة «البنرات».')}</div>
            </div>
          </Card>
          <Card title={t('صورة الغلاف')} pad>
            <ImageUpload value={form.cover_url} onChange={(u) => set('cover_url', u)} label={t('رفع صورة الغلاف')} />
          </Card>
          <Card title={t('صفحات من الكتاب')} pad>
            <p className="small muted" style={{ marginTop: 0 }}>{t('صفحتان يقرؤهما الزائر من زر «اقرأ أول صفحة» ومن الصور المصغّرة. صورة JPG أو PNG لكل صفحة.')}</p>
            <div className="stack">
              <Field label={t('الصفحة الأولى')}><ImageUpload value={form.sample_page_1_url} onChange={(u) => set('sample_page_1_url', u)} label={t('رفع الصفحة الأولى')} /></Field>
              <Field label={t('الصفحة الثانية')}><ImageUpload value={form.sample_page_2_url} onChange={(u) => set('sample_page_2_url', u)} label={t('رفع الصفحة الثانية')} /></Field>
            </div>
          </Card>
        </div>
      </div>
      {stockOpen && b && <StockModal book={b} onClose={() => setStockOpen(false)} />}
      {deleteOpen && <ConfirmModal title={t('حذف الكتاب')} danger message={t('حذف "{0}"؟ إن كانت له مبيعات سابقة فسيتحول إلى مسودة بدلاً من الحذف.', form.title_ar)} confirmLabel={t('حذف')} loading={remove.isPending} onConfirm={() => remove.mutate()} onClose={() => setDeleteOpen(false)} />}
    </form>
  );
}

function StockModal({ book, onClose }: { book: Book; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<'restock' | 'damaged' | 'adjustment'>('restock');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const n = Number(qty || 0);
  const change = mode === 'restock' ? n : mode === 'damaged' ? -n : n - book.stock;
  const m = useMutation({
    mutationFn: () => api<{ stock: number }>(`/admin/books/${book.id}/stock`, { body: { change, reason: mode, note: note || null } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['book', String(book.id)] });
      qc.invalidateQueries({ queryKey: ['stock', book.id] });
      qc.invalidateQueries({ queryKey: ['books'] });
      toast(t('المخزون الآن {0}', r.stock));
      onClose();
    },
  });
  return (
    <Modal title={t('تعديل المخزون')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!qty || change === 0} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      <div className="muted">{book.title_ar} {t('· المخزون الحالي')} <span className="num">{book.stock}</span></div>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('نوع التعديل')}>
        <Select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
          <option value="restock">{t('توريد (إضافة نسخ)')}</option>
          <option value="damaged">{t('تالف أو مفقود (خصم نسخ)')}</option>
          <option value="adjustment">{t('جرد (تحديد الكمية الفعلية)')}</option>
        </Select>
      </Field>
      <Field label={mode === 'adjustment' ? t('الكمية الفعلية بعد الجرد') : t('عدد النسخ')} hint={qty ? t('المخزون بعد الحفظ: {0}', book.stock + change) : undefined}>
        <Input ltr inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} autoFocus />
      </Field>
      <Field label={t('ملاحظة')}><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('مثال: شحنة من المطبعة')} /></Field>
    </Modal>
  );
}

function StockHistory({ bookId }: { bookId: number }) {
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ['stock', bookId, page], queryFn: () => api<Page<StockMovement>>(`/admin/books/${bookId}/stock-movements`, { query: { page, pageSize: 10 } }) });
  return (
    <Card title={t('سجل المخزون')}>
      <table className="table">
        <thead><tr><th>{t('التاريخ')}</th><th>{t('السبب')}</th><th>{t('التغيير')}</th><th>{t('بعده')}</th><th>{t('بواسطة')}</th></tr></thead>
        <tbody>
          {data?.data.length === 0 && <tr><td colSpan={5} className="muted">{t('لا توجد حركات بعد')}</td></tr>}
          {data?.data.map((m) => (
            <tr key={m.id}>
              <td className="small">{dateTime(m.created_at)}</td>
              <td>{stockReason[m.reason] ?? m.reason}{m.order_number && <> · <Link to={`/orders/${m.order_id}`} className="num">{m.order_number}</Link></>}{m.note && <div className="small muted">{m.note}</div>}</td>
              <td className="num" style={{ color: m.change > 0 ? 'var(--green)' : 'var(--red)' }}>{m.change > 0 ? `+${m.change}` : m.change}</td>
              <td className="num">{m.stock_after}</td>
              <td className="small">{m.admin_name ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={data} onPage={setPage} />
    </Card>
  );
}
