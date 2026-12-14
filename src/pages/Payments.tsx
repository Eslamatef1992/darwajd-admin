import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type Page } from '../api/client';
import { Button, Card, Empty, Input, PageHeader, Pagination, Pill, Select, SkeletonRows, useToast } from '../components/ui';
import { dateTime, money, paymentMethod, providerLabel } from '../lib/format';
import { useDebounced } from '../lib/useDebounced';
import { t } from '../i18n';

interface PaymentRow { id: number; provider: string; method: string | null; amount: string; status: string; track_id: string | null; payment_id: string | null; reference: string | null; created_at: string; order_id: number; order_number: string; channel: string; customer_name: string | null; currency?: string }
const statusPill: Record<string, { label: string; tone: 'green' | 'red' | 'amber' | 'gray' }> = {
  captured: { label: t('ناجح'), tone: 'green' }, failed: { label: t('فشل'), tone: 'red' }, pending: { label: t('معلق'), tone: 'amber' }, refunded: { label: t('مسترجع'), tone: 'gray' },
};

export function PaymentsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [provider, setProvider] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const { data, isLoading } = useQuery({ queryKey: ['payments', page, status, provider, q], queryFn: () => api<Page<PaymentRow>>('/payments', { query: { page, status, provider, search: q } }), placeholderData: keepPreviousData });
  const recheck = useMutation({
    mutationFn: (id: number) => api(`/payments/${id}/recheck`, { body: {} }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['payments'] }); toast(t('تم التحقق من Tap')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  return (
    <>
      <PageHeader title={t('المدفوعات')} sub={t('عمليات Tap والدفع في المعارض')} />
      <Card>
        <div className="toolbar">
          <Input className="search" placeholder={t('رقم الطلب أو Track ID أو المرجع')} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <Select value={provider} onChange={(e) => { setProvider(e.target.value); setPage(1); }}>
            <option value="">{t('كل المصادر')}</option><option value="tap">Tap</option><option value="upayments">UPayments</option><option value="cash">{t('نقداً')}</option><option value="card_terminal">{t('جهاز كي نت')}</option>
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">{t('كل الحالات')}</option>{Object.entries(statusPill).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>{t('التاريخ')}</th><th>{t('الطلب')}</th><th>{t('المصدر')}</th><th>{t('المرجع')}</th><th>{t('الحالة')}</th><th>{t('المبلغ')}</th><th /></tr></thead>
            {isLoading ? <SkeletonRows cols={7} /> : (
              <tbody>
                {data?.data.map((p) => (
                  <tr key={p.id}>
                    <td className="small">{dateTime(p.created_at)}</td>
                    <td><Link to={`/orders/${p.order_id}`} className="num">{p.order_number}</Link><div className="small muted">{p.customer_name}</div></td>
                    <td>{providerLabel[p.provider]}{p.method && (p.provider === 'tap' || p.provider === 'upayments') && <div className="small muted">{paymentMethod[p.method] ?? p.method}</div>}</td>
                    <td className="num small">{p.track_id ?? p.reference ?? '—'}</td>
                    <td><Pill tone={statusPill[p.status].tone}>{statusPill[p.status].label}</Pill></td>
                    <td className="num">{money(p.amount, p.currency)}</td>
                    <td>{p.provider === 'tap' && p.status === 'pending' && p.track_id && <Button variant="ghost" size="sm" loading={recheck.isPending && recheck.variables === p.id} onClick={() => recheck.mutate(p.id)}>{t('تحقق الآن')}</Button>}</td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
        {data?.total === 0 && <Empty title={t('لا توجد مدفوعات')} />}
        <Pagination page={data} onPage={setPage} />
      </Card>
    </>
  );
}
