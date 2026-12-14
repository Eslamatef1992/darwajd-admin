import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, type Page } from '../api/client';
import type { Book, Category } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookCover, Button, Card, Empty, Input, PageHeader, Pagination, Pill, Select, SkeletonRows } from '../components/ui';
import { effectivePrice, kwd } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';
import { t } from '../i18n';

export function StockPill({ stock, threshold }: { stock: number; threshold: number }) {
  if (stock <= 0) return <Pill tone="red">{t('نفدت')}{stock < 0 ? <span className="num"> ({stock})</span> : null}</Pill>;
  if (stock <= threshold) return <Pill tone="amber"><span className="num">{stock}</span> {t('منخفض')}</Pill>;
  return <Pill tone="green"><span className="num">{stock}</span> {t('متوفر')}</Pill>;
}

export function BooksPage() {
  const nav = useNavigate();
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debounced = useDebounced(search);
  const f = {
    search: params.get('search') ?? '', status: params.get('status') ?? '', category_id: params.get('category_id') ?? '',
    stock: params.get('stock') ?? '', sort: params.get('sort') ?? 'newest', page: Number(params.get('page') ?? 1),
  };
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p, { replace: true });
  };
  useEffect(() => { if (debounced !== f.search) set('search', debounced); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api<{ data: Category[] }>('/admin/categories') });
  const { data, isLoading } = useQuery({ queryKey: ['books', f], queryFn: () => api<Page<Book>>('/admin/books', { query: f }), placeholderData: keepPreviousData });
  const filtered = Boolean(f.search || f.status || f.category_id || f.stock);

  return (
    <>
      <PageHeader title={t('الكتب والمخزون')} sub={data ? <span><span className="num">{data.total}</span> {t('كتاب')}</span> : undefined}
        actions={can('editor') && <Button onClick={() => nav('/books/new')}>{t('إضافة كتاب')}</Button>} />
      <Card>
        <div className="toolbar">
          <Input className="search" placeholder={t('ابحث بالعنوان أو المؤلف أو ISBN')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('بحث')} />
          <Select value={f.category_id} onChange={(e) => set('category_id', e.target.value)} aria-label={t('الرف')}>
            <option value="">{t('كل الرفوف')}</option>
            {cats.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name_ar}</option>)}
          </Select>
          <Select value={f.status} onChange={(e) => set('status', e.target.value)} aria-label={t('الحالة')}>
            <option value="">{t('كل الحالات')}</option><option value="published">{t('منشور')}</option><option value="draft">{t('مسودة')}</option>
          </Select>
          <Select value={f.stock} onChange={(e) => set('stock', e.target.value)} aria-label={t('المخزون')}>
            <option value="">{t('كل المخزون')}</option><option value="in">{t('متوفر')}</option><option value="low">{t('منخفض')}</option><option value="out">{t('نفد')}</option>
          </Select>
          <Select value={f.sort} onChange={(e) => set('sort', e.target.value)} aria-label={t('الترتيب')}>
            <option value="newest">{t('الأحدث')}</option><option value="title">{t('العنوان')}</option><option value="stock">{t('الأقل مخزوناً')}</option><option value="price">{t('السعر')}</option>
          </Select>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th /><th>{t('الكتاب')}</th><th>{t('الرف')}</th><th>ISBN</th><th>{t('السعر')}</th><th>{t('المخزون')}</th><th>{t('الحالة')}</th></tr></thead>
            {isLoading ? <SkeletonRows cols={7} /> : (
              <tbody>
                {data?.data.map((b) => (
                  <tr key={b.id} className="clickable" onClick={() => nav(`/books/${b.id}`)}>
                    <td style={{ width: 56 }}><BookCover src={b.cover_url} title={b.title_ar} color={b.shelf_color} /></td>
                    <td><div style={{ fontWeight: 500 }}>{b.title_ar}</div><div className="small muted">{b.author_name ?? ''}</div></td>
                    <td>{b.category_name ?? '—'}</td>
                    <td className="num small">{b.isbn ?? '—'}</td>
                    <td className="num">
                      {effectivePrice(b) !== b.price ? <>{kwd(b.sale_price)}<div className="small muted" style={{ textDecoration: 'line-through' }}>{kwd(b.price)}</div></> : kwd(b.price)}
                    </td>
                    <td><StockPill stock={b.stock} threshold={b.low_stock_threshold} /></td>
                    <td>{b.status === 'published' ? <Pill tone="green">{t('منشور')}</Pill> : <Pill tone="gray">{t('مسودة')}</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
          {data?.total === 0 && (
            <Empty title={filtered ? t('لا توجد كتب مطابقة') : t('لم تُضف كتب بعد')}>
              {filtered ? <Button variant="ghost" onClick={() => { setSearch(''); setParams({}); }}>{t('مسح الفلاتر')}</Button> : <Link to="/books/new">{t('أضف أول كتاب')}</Link>}
            </Empty>
          )}
        </div>
        <Pagination page={data} onPage={(p) => set('page', String(p))} />
      </Card>
    </>
  );
}
