import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { api, type Page } from '../api/client';
import { messageType, type ContactMessage } from './Messages';
import type { OrderStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookCover, Card, Empty, PageHeader, Pill } from '../components/ui';
import { dateTime, kwd, money, orderStatus } from '../lib/format';
import { t } from '../i18n';

interface Dashboard {
  today: { total: string; web: string; pos: string; orders: number };
  yesterday: { total: string; web: string; pos: string; orders: number };
  orders_by_status: Partial<Record<OrderStatus, number>>;
  low_stock: { id: number; title_ar: string; stock: number; low_stock_threshold: number; cover_url: string | null }[];
  top_sellers: { book_id: number; title: string; quantity: number; revenue: string }[];
  recent_orders: { id: number; number: string; channel: 'web' | 'pos'; status: OrderStatus; total: string; customer_name: string | null; created_at: string; currency?: string }[];
  daily_sales: { day: string; total: string }[];
}

function Delta({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="delta muted">{t('لا مبيعات أمس للمقارنة')}</span>;
  const pct = Math.round(((now - before) / before) * 100);
  return <span className={`delta ${pct >= 0 ? 'up' : 'down'}`}><span className="num">{pct >= 0 ? '+' : ''}{pct}%</span> {t('مقارنة بأمس')}</span>;
}

export function DashboardPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const messages = useQuery({ queryKey: ['contact-messages', 'dashboard'], queryFn: () => api<Page<ContactMessage>>('/admin/contact-messages', { query: { status: 'new', pageSize: 5 } }), refetchInterval: 60_000 });
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Dashboard>('/admin/dashboard'), refetchInterval: 60_000 });

  const toShip = (data?.orders_by_status.paid ?? 0) + (data?.orders_by_status.processing ?? 0);
  const max = Math.max(1, ...(data?.daily_sales.map((d) => Number(d.total)) ?? [1]));
  const todayKey = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

  // Fill the last 30 days so missing days show as empty bars.
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.now() + 3 * 3600_000 - (29 - i) * 86400_000).toISOString().slice(0, 10);
    return { day: d, total: Number(data?.daily_sales.find((x) => x.day === d)?.total ?? 0) };
  });

  return (
    <>
      <PageHeader title={t('أهلاً {0}', user?.name ?? '')} sub={t('ملخص المبيعات اليوم (بتوقيت الكويت)')} />
      <div className="grid-4">
        <Card>
          <div className="stat">
            <span className="label">{t('مبيعات اليوم')}</span>
            {isLoading ? <div className="skeleton" style={{ height: 36 }} /> : <span className="value num">{kwd(data?.today.total)}</span>}
            {data && <Delta now={Number(data.today.total)} before={Number(data.yesterday.total)} />}
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="label">{t('من الموقع / من المعرض')}</span>
            <span className="value num" style={{ fontSize: 20 }}>{kwd(data?.today.web, false)} / {kwd(data?.today.pos, false)}</span>
            <span className="delta muted">{t('د.ك')}</span>
          </div>
        </Card>
        <Card>
          <div className="stat">
            <span className="label">{t('طلبات اليوم')}</span>
            <span className="value num">{data?.today.orders ?? '—'}</span>
            <span className="delta muted">{t('أمس:')} <span className="num">{data?.yesterday.orders ?? 0}</span></span>
          </div>
        </Card>
        <Card>
          <div className="stat" style={{ cursor: 'pointer' }} onClick={() => nav('/orders?status=paid')}>
            <span className="label">{t('بانتظار التجهيز والشحن')}</span>
            <span className="value num">{toShip}</span>
            <span className="delta"><Link to="/orders?status=paid">{t('عرض الطلبات')}</Link></span>
          </div>
        </Card>
      </div>

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <Card title={t('المبيعات آخر ٣٠ يوماً')} pad>
          <div className="bars" role="img" aria-label={t('رسم المبيعات اليومية')}>
            {days.map((d) => (
              <div key={d.day} className={`bar ${d.day === todayKey ? 'today' : ''}`} style={{ height: `${(d.total / max) * 100}%` }} title={`${d.day}: ${kwd(d.total)}`} />
            ))}
          </div>
          <div className="row small muted" style={{ marginTop: 8 }}>
            <span className="num">{days[0].day}</span><span className="spacer" /><span>{t('اليوم')}</span>
          </div>
        </Card>
        <Card title={t('الطلبات حسب الحالة')} pad>
          <div className="stack" style={{ gap: 8 }}>
            {(['pending_payment', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((s) => (
              <Link key={s} to={`/orders?status=${s}`} className="row" style={{ color: 'inherit' }}>
                <Pill tone={orderStatus[s].tone}>{orderStatus[s].label}</Pill>
                <span className="spacer" />
                <span className="num">{data?.orders_by_status[s] ?? 0}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid-3">
        <Card title={t('آخر الطلبات')} actions={<Link to="/orders" className="small">{t('الكل')}</Link>}>
          {data && !data.recent_orders.length ? <Empty title={t('لا توجد طلبات بعد')} /> : (
            <table className="table">
              <tbody>
                {data?.recent_orders.map((o) => (
                  <tr key={o.id} className="clickable" onClick={() => nav(`/orders/${o.id}`)}>
                    <td><div className="num">{o.number}</div><div className="small muted">{dateTime(o.created_at)}</div></td>
                    <td><Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill></td>
                    <td className="num">{money(o.total, o.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title={t('الأكثر مبيعاً (٣٠ يوماً)')}>
          {data && !data.top_sellers.length ? <Empty title={t('لا مبيعات بعد')} /> : (
            <table className="table">
              <tbody>
                {data?.top_sellers.map((row, i) => (
                  <tr key={row.book_id ?? i}>
                    <td className="num muted">{i + 1}</td>
                    <td>{row.title}</td>
                    <td className="num">{row.quantity} {t('نسخة')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card title={t('مخزون منخفض')} actions={<Link to="/books?stock=low" className="small">{t('الكل')}</Link>}>
          {data && !data.low_stock.length ? <Empty title={t('المخزون جيد')} /> : (
            <table className="table">
              <tbody>
                {data?.low_stock.map((b) => (
                  <tr key={b.id} className="clickable" onClick={() => nav(`/books/${b.id}`)}>
                    <td style={{ width: 52 }}><BookCover src={b.cover_url} title={b.title_ar} /></td>
                    <td>{b.title_ar}</td>
                    <td>{b.stock <= 0 ? <Pill tone="red">{t('نفدت')}</Pill> : <Pill tone="amber"><span className="num">{b.stock}</span> {t('متبقية')}</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card title={<>{t('رسائل تواصل معنا الجديدة')} {!!messages.data?.total && <span className="count num">{messages.data.total}</span>}</>} actions={<Link to="/messages" className="small">{t('الكل')}</Link>}>
        {messages.data && !messages.data.total ? <Empty title={t('لا توجد رسائل جديدة')} /> : (
          <table className="table">
            <tbody>
              {messages.data?.data.map((m) => (
                <tr key={m.id} className="clickable" onClick={() => nav('/messages')}>
                  <td style={{ width: 110 }}><Pill tone={m.type === 'publish' ? 'blue' : m.type === 'request' ? 'amber' : 'gray'}>{messageType[m.type]}</Pill></td>
                  <td style={{ fontWeight: 500 }}>{m.name}<div className="small muted num">{m.phone ?? m.email}</div></td>
                  <td className="small" style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.message}</td>
                  <td className="small muted">{dateTime(m.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  );
}
