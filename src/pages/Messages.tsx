import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fragment, useState } from 'react';
import { api, type Page } from '../api/client';
import { Button, Card, Empty, PageHeader, Pagination, Pill, SkeletonRows } from '../components/ui';
import { dateTime } from '../lib/format';
import { t } from '../i18n';

export interface ContactMessage {
  id: number; type: 'request' | 'publish' | 'other'; name: string; email: string | null; phone: string | null; subject: string | null;
  message: string; status: 'new' | 'handled'; created_at: string;
  book_title?: string | null; book_genre?: string | null; published_before?: number | boolean | null; attachment_url?: string | null;
}

export const messageType = { request: t('طلب'), publish: t('نشر كتاب'), other: t('أخرى') } as const;
const genre: Record<string, string> = { novel: t('رواية'), poetry: t('شعر'), self_development: t('تطوير ذات'), english: t('إنجليزي') };

/** Contact us messages from the website. Each one is also emailed to the address in Settings. */
export function MessagesPage() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<'' | 'new' | 'handled'>('new');
  const [type, setType] = useState<'' | ContactMessage['type']>('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['contact-messages', status, type, page],
    queryFn: () => api<Page<ContactMessage>>('/admin/contact-messages', { query: { status, type, page } }),
    placeholderData: keepPreviousData,
  });
  const mark = useMutation({
    mutationFn: ({ id, to }: { id: number; to: 'new' | 'handled' }) => api(`/admin/contact-messages/${id}`, { method: 'PATCH', body: { status: to } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contact-messages'] }),
  });

  return (
    <>
      <PageHeader title={t('رسائل تواصل معنا')} sub={t('كل رسالة تُرسل أيضاً إلى البريد المحدد في الإعدادات')} />
      <Card>
        <div className="tabs" role="tablist">
          {([['new', t('جديدة')], ['handled', t('تمت متابعتها')], ['', t('الكل')]] as const).map(([v, l]) => (
            <button key={v || 'all'} role="tab" aria-selected={status === v} className={`tab ${status === v ? 'active' : ''}`} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>
          ))}
          <span style={{ flex: 1 }} />
          {([['', t('كل المواضيع')], ['request', messageType.request], ['publish', messageType.publish], ['other', messageType.other]] as const).map(([v, l]) => (
            <button key={v || 'any'} className={`tab ${type === v ? 'active' : ''}`} onClick={() => { setType(v); setPage(1); }}>{l}</button>
          ))}
        </div>
        {isLoading ? <SkeletonRows cols={5} /> : (
          <table className="table">
            <thead><tr><th>{t('الموضوع')}</th><th>{t('الاسم')}</th><th>{t('رقم الهاتف')}</th><th>{t('البريد الإلكتروني')}</th><th>{t('التاريخ')}</th><th>{t('الحالة')}</th><th /></tr></thead>
            <tbody>
              {data?.data.map((m) => (
                <Fragment key={m.id}>
                  <tr onClick={() => setOpen(open === m.id ? null : m.id)} style={{ cursor: 'pointer' }}>
                    <td><Pill tone={m.type === 'publish' ? 'blue' : m.type === 'request' ? 'amber' : 'gray'}>{messageType[m.type]}</Pill></td>
                    <td style={{ fontWeight: 500 }}>{m.name}</td>
                    <td className="num">{m.phone ? <a href={`tel:${m.phone}`} onClick={(e) => e.stopPropagation()}>{m.phone}</a> : '—'}</td>
                    <td className="num">{m.email ? <a href={`mailto:${m.email}`} onClick={(e) => e.stopPropagation()}>{m.email}</a> : '—'}</td>
                    <td className="small">{dateTime(m.created_at)}</td>
                    <td>{m.status === 'new' ? <Pill tone="green">{t('جديدة')}</Pill> : <Pill tone="gray">{t('تمت متابعتها')}</Pill>}</td>
                    <td>
                      <Button size="sm" variant="ghost" loading={mark.isPending && mark.variables?.id === m.id}
                        onClick={(e) => { e.stopPropagation(); mark.mutate({ id: m.id, to: m.status === 'new' ? 'handled' : 'new' }); }}>
                        {m.status === 'new' ? t('تمت المتابعة') : t('إرجاعها جديدة')}
                      </Button>
                    </td>
                  </tr>
                  {open === m.id && (
                    <tr>
                      <td colSpan={7} style={{ background: 'var(--paper-50, #fbfaf7)' }}>
                        <div className="stack" style={{ gap: 6 }}>
                          {m.subject && <div><strong>{t('العنوان:')}</strong> {m.subject}</div>}
                          {m.type === 'publish' && (
                            <div className="small">
                              {t('عنوان الكتاب:')} {m.book_title ?? '—'} · {t('النوع:')} {m.book_genre ? genre[m.book_genre] ?? m.book_genre : '—'} · {t('نشر من قبل:')} {m.published_before == null ? '—' : m.published_before ? t('نعم') : t('لا')}
                              {m.attachment_url && <> · <a href={m.attachment_url} target="_blank" rel="noreferrer">{t('تحميل الملف')}</a></>}
                            </div>
                          )}
                          <div style={{ whiteSpace: 'pre-wrap' }}>{m.message}</div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
        {data?.total === 0 && <Empty title={status === 'new' ? t('لا توجد رسائل جديدة') : t('لا توجد رسائل')} />}
        <Pagination page={data} onPage={setPage} />
      </Card>
    </>
  );
}
