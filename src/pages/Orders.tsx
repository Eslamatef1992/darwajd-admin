import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, qs, tokenStore, type Page } from '../api/client';
import type { OrderRow, OrderStatus } from '../api/types';
import { Button, Card, Empty, Input, PageHeader, Pagination, Pill, Select, SkeletonRows } from '../components/ui';
import { dateTime, kwd, orderStatus, paymentMethod, paymentStatus } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';

const tabs: (OrderStatus | '')[] = ['', 'pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

export function OrdersPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') ?? '');
  const debounced = useDebounced(search);
  const filters = {
    status: params.get('status') ?? '',
    channel: params.get('channel') ?? '',
    payment_method: params.get('payment_method') ?? '',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    search: params.get('search') ?? '',
    page: Number(params.get('page') ?? 1),
  };
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    if (k !== 'page') p.delete('page');
    setParams(p, { replace: true });
  };
  useEffect(() => {
    if (debounced !== filters.search) set('search', debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const counts = useQuery({ queryKey: ['orders', 'counts'], queryFn: () => api<Record<string, number>>('/admin/orders/counts') });
  const { data, isLoading } = useQuery({
    queryKey: ['orders', filters],
    queryFn: () => api<Page<OrderRow>>('/admin/orders', { query: filters }),
    placeholderData: keepPreviousData,
  });
  const filtered = Boolean(filters.search || filters.channel || filters.payment_method || filters.from || filters.to);

  async function exportCsv() {
    const { page: _p, ...rest } = filters;
    void _p;
    const res = await fetch(`${import.meta.env.VITE_API_URL ?? ''}/api/admin/orders/export.csv${qs(rest)}`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <PageHeader title="الطلبات" sub="طلبات الموقع ومبيعات المعارض" actions={<Button variant="outline" onClick={exportCsv}>تصدير CSV</Button>} />
      <Card>
        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t || 'all'} role="tab" aria-selected={filters.status === t} className={`tab ${filters.status === t ? 'active' : ''}`} onClick={() => set('status', t)}>
              {t ? orderStatus[t].label : 'الكل'}
              {t && counts.data?.[t] ? <span className="count num">{counts.data[t]}</span> : null}
            </button>
          ))}
        </div>
        <div className="toolbar">
          <Input className="search" placeholder="ابحث برقم الطلب أو الهاتف أو الاسم" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="بحث" />
          <Select value={filters.channel} onChange={(e) => set('channel', e.target.value)} aria-label="القناة">
            <option value="">كل القنوات</option>
            <option value="web">الموقع</option>
            <option value="pos">المعرض (نقطة البيع)</option>
          </Select>
          <Select value={filters.payment_method} onChange={(e) => set('payment_method', e.target.value)} aria-label="طريقة الدفع">
            <option value="">كل طرق الدفع</option>
            {['knet', 'cc', 'apple-pay', 'google-pay', 'cash', 'card', 'split'].map((m) => <option key={m} value={m}>{paymentMethod[m]}</option>)}
          </Select>
          <label className="row small">من <Input type="date" value={filters.from} onChange={(e) => set('from', e.target.value)} style={{ width: 150 }} /></label>
          <label className="row small">إلى <Input type="date" value={filters.to} onChange={(e) => set('to', e.target.value)} style={{ width: 150 }} /></label>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>رقم الطلب</th><th>التاريخ</th><th>العميل</th><th>القناة</th><th>الكتب</th><th>الدفع</th><th>الحالة</th><th>الإجمالي</th></tr>
            </thead>
            {isLoading ? <SkeletonRows cols={8} /> : (
              <tbody>
                {data?.data.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => nav(`/orders/${o.id}`)}>
                    <td className="num" style={{ fontWeight: 500 }}>{o.number}</td>
                    <td className="small">{dateTime(o.created_at)}</td>
                    <td>{o.customer_name ?? '—'}<div className="small muted num">{o.customer_phone}</div></td>
                    <td>{o.channel === 'pos' ? <Pill tone="gray">المعرض</Pill> : <Pill tone="blue">الموقع</Pill>}</td>
                    <td className="num">{o.item_count}</td>
                    <td>
                      <Pill tone={paymentStatus[o.payment_status].tone}>{paymentStatus[o.payment_status].label}</Pill>
                      <div className="small muted">{o.payment_method ? paymentMethod[o.payment_method] ?? o.payment_method : ''}</div>
                    </td>
                    <td><Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill></td>
                    <td className="num">{kwd(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
          {data && data.total === 0 && (
            <Empty title={filtered ? 'لا توجد نتائج' : 'لا توجد طلبات بعد'}>
              {filtered ? <Button variant="ghost" onClick={() => { setSearch(''); setParams({}); }}>مسح الفلاتر</Button> : 'ستظهر هنا طلبات الموقع ومبيعات المعارض.'}
            </Empty>
          )}
        </div>
        <Pagination page={data} onPage={(p) => set('page', String(p))} />
      </Card>
    </>
  );
}
