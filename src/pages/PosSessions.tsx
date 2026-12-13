import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Page } from '../api/client';
import type { PosSession } from '../api/types';
import { Card, Empty, PageHeader, Pagination, Pill } from '../components/ui';
import { dateTime, money } from '../lib/format';
import { t } from '../i18n';

export function PosSessionsPage() {
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ['pos-sessions', page], queryFn: () => api<Page<PosSession>>('/admin/pos/sessions', { query: { page } }) });
  return (
    <>
      <PageHeader title={t('جلسات نقطة البيع')} sub={t('جلسات البيع في المعارض وإغلاق الصندوق')} />
      <Card>
        <table className="table">
          <thead><tr><th>{t('المعرض')}</th><th>{t('الموظف')}</th><th>{t('فتح')}</th><th>{t('إغلاق')}</th><th>{t('النقد المتوقع')}</th><th>{t('النقد الفعلي')}</th><th>{t('الفرق')}</th><th>{t('البطاقات')}</th><th /></tr></thead>
          <tbody>
            {data?.data.map((s) => {
              const diff = Number(s.difference ?? 0);
              return (
                <tr key={s.id}>
                  <td style={{ fontWeight: 500 }}>{s.location}</td>
                  <td>{s.cashier_name}</td>
                  <td className="small">{dateTime(s.opened_at)}</td>
                  <td className="small">{s.status === 'open' ? <Pill tone="green">{t('مفتوحة')}</Pill> : dateTime(s.closed_at)}</td>
                  <td className="num">{s.expected_cash ? money(s.expected_cash, s.currency) : '—'}</td>
                  <td className="num">{s.counted_cash ? money(s.counted_cash, s.currency) : '—'}</td>
                  <td className="num" style={{ color: diff < 0 ? 'var(--red)' : diff > 0 ? 'var(--amber-dark)' : undefined }}>{s.difference ? money(s.difference, s.currency) : '—'}</td>
                  <td className="num">{s.card_total ? money(s.card_total, s.currency) : '—'}</td>
                  <td><Link to={`/orders?channel=pos`}>{t('المبيعات')}</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data?.total === 0 && <Empty title={t('لم تُفتح جلسات بيع بعد')} />}
        <Pagination page={data} onPage={setPage} />
      </Card>
    </>
  );
}
