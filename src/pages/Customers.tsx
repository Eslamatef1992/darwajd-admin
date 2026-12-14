import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type Page } from '../api/client';
import type { Customer, OrderStatus } from '../api/types';
import { Card, Empty, Input, PageHeader, Pagination, Pill, Select, SkeletonRows } from '../components/ui';
import { dateOnly, dateTime, kwd, money, orderStatus } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';
import { t } from '../i18n';

export function CustomersPage() {
  const nav = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const q = useDebounced(search);
  const { data, isLoading } = useQuery({ queryKey: ['customers', page, q, type], queryFn: () => api<Page<Customer>>('/admin/customers', { query: { page, search: q, type } }), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title={t('العملاء')} />
      <Card>
        <div className="toolbar">
          <Input className="search" placeholder={t('ابحث بالاسم أو الهاتف أو البريد')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">{t('الكل')}</option><option value="registered">{t('مسجلون')}</option><option value="guest">{t('زوار')}</option>
          </Select>
        </div>
        <table className="table">
          <thead><tr><th>{t('العميل')}</th><th>{t('الهاتف')}</th><th>{t('النوع')}</th><th>{t('الطلبات')}</th><th>{t('إجمالي المشتريات')}</th><th>{t('منذ')}</th></tr></thead>
          {isLoading ? <SkeletonRows cols={6} /> : (
            <tbody>
              {data?.data.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => nav(`/customers/${c.id}`)}>
                  <td>{c.name ?? '—'}<div className="small muted num">{c.email}</div></td>
                  <td className="num">{c.phone ?? '—'}</td>
                  <td>{c.is_guest ? <Pill tone="gray">{t('زائر')}</Pill> : <Pill tone="blue">{t('مسجل')}</Pill>}</td>
                  <td className="num">{c.order_count}</td>
                  <td className="num">{kwd(c.total_spent)}</td>
                  <td className="small">{dateOnly(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          )}
        </table>
        {data?.total === 0 && <Empty title={t('لا يوجد عملاء')} />}
        <Pagination page={data} onPage={setPage} />
      </Card>
    </>
  );
}

interface CustomerDetail extends Customer {
  addresses: { id: number; governorate: string; area: string; block: string; street: string; house: string; is_default: number }[];
  orders: { id: number; number: string; channel: string; status: OrderStatus; total: string; created_at: string; currency?: string }[];
}

export function CustomerDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: c } = useQuery({ queryKey: ['customer', id], queryFn: () => api<CustomerDetail>(`/admin/customers/${id}`) });
  if (!c) return <div className="skeleton" style={{ height: 300 }} />;
  return (
    <>
      <div className="small"><Link to="/customers">{t('العملاء')}</Link> / {c.name ?? c.phone}</div>
      <PageHeader title={c.name ?? t('عميل')} sub={<span className="row">{c.is_guest ? <Pill tone="gray">{t('زائر')}</Pill> : <Pill tone="blue">{t('مسجل')}</Pill>}<span className="muted small">{t('منذ')} {dateOnly(c.created_at)}</span></span>} />
      <div className="grid-3" style={{ gridTemplateColumns: '1fr 2fr', alignItems: 'start' }}>
        <div className="stack">
          <Card title={t('التواصل')} pad>
            <dl className="dl"><dt>{t('الهاتف')}</dt><dd className="num">{c.phone ?? '—'}</dd><dt>{t('البريد')}</dt><dd className="num">{c.email ?? '—'}</dd></dl>
          </Card>
          <Card title={t('العناوين')} pad>
            {c.addresses.length === 0 ? <span className="muted">{t('لا توجد عناوين')}</span> : c.addresses.map((a) => (
              <div key={a.id} style={{ marginBottom: 8 }}>{a.governorate}{t('،')} {a.area}{t('، قطعة')} {a.block}{t('، شارع')} {a.street}{t('، منزل')} {a.house} {a.is_default ? <Pill tone="blue">{t('افتراضي')}</Pill> : null}</div>
            ))}
          </Card>
        </div>
        <Card title={t('الطلبات ({0})', c.orders.length)}>
          <table className="table">
            <tbody>
              {c.orders.map((o) => (
                <tr key={o.id} className="clickable" onClick={() => nav(`/orders/${o.id}`)}>
                  <td className="num">{o.number}</td><td className="small">{dateTime(o.created_at)}</td>
                  <td><Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill></td><td className="num">{money(o.total, o.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {c.orders.length === 0 && <Empty title={t('لا طلبات')} />}
        </Card>
      </div>
    </>
  );
}
