import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Settings } from '../api/types';
import { Button, Card, Field, Input, PageHeader, Pill, Textarea, useToast } from '../components/ui';

interface Integrations {
  upayments: { configured: boolean; mode: 'test' | 'live'; webhook_url: string };
  mailgun: { configured: boolean; domain: string; from: string; region: string };
}

export function SettingsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/admin/settings') });
  const integ = useQuery({ queryKey: ['integrations'], queryFn: () => api<Integrations>('/admin/settings/integrations') });
  const [f, setF] = useState<Settings | null>(null);
  const [areas, setAreas] = useState<Record<string, string>>({});
  const [testTo, setTestTo] = useState('');
  useEffect(() => {
    if (data) {
      setF(data);
      setAreas(Object.fromEntries(data.governorates.map((g) => [g.name, g.areas.join('، ')])));
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () => api<Settings>('/admin/settings', { method: 'PUT', body: { ...f, governorates: f!.governorates.map((g) => ({ name: g.name, areas: (areas[g.name] ?? '').split(/[،,\n]/).map((s) => s.trim()).filter(Boolean) })) } }),
    onSuccess: (s) => { qc.setQueryData(['settings'], s); toast('تم حفظ الإعدادات'); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const test = useMutation({
    mutationFn: () => api<{ sent: boolean }>('/admin/settings/integrations/mailgun/test', { body: { to: testTo } }),
    onSuccess: () => toast('أُرسل بريد تجريبي، تحقق من صندوق الوارد'),
    onError: () => toast('فشل الإرسال. تحقق من مفتاح Mailgun والنطاق على الخادم', 'error'),
  });

  if (!f) return <div className="skeleton" style={{ height: 400 }} />;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF({ ...f, [k]: v });

  return (
    <>
      <PageHeader title="إعدادات المتجر" actions={<Button loading={save.isPending} onClick={() => save.mutate()}>حفظ الإعدادات</Button>} />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Card title="المتجر والتوصيل" pad>
            <div className="grid-2">
              <Field label="اسم المتجر"><Input value={f.store_name} onChange={(e) => set('store_name', e.target.value)} /></Field>
              <Field label="رقم واتساب"><Input ltr value={f.whatsapp_number} onChange={(e) => set('whatsapp_number', e.target.value)} placeholder="+965" /></Field>
              <Field label="رسوم التوصيل (د.ك)"><Input ltr inputMode="decimal" value={f.delivery_fee} onChange={(e) => set('delivery_fee', e.target.value)} /></Field>
              <Field label="توصيل مجاني للطلبات من (د.ك)"><Input ltr inputMode="decimal" value={f.free_shipping_threshold} onChange={(e) => set('free_shipping_threshold', e.target.value)} /></Field>
              <Field label="حساب إنستغرام"><Input ltr value={f.instagram_url} onChange={(e) => set('instagram_url', e.target.value)} /></Field>
              <Field label="حد المخزون المنخفض الافتراضي"><Input ltr inputMode="numeric" value={String(f.default_low_stock_threshold)} onChange={(e) => set('default_low_stock_threshold', Number(e.target.value.replace(/\D/g, '')))} /></Field>
            </div>
          </Card>
          <Card title="نقطة البيع في المعارض" pad>
            <div className="grid-2">
              <Field label="تنبيه فرق النقد عند الإغلاق أكبر من (د.ك)"><Input ltr inputMode="decimal" value={f.pos_cash_difference_threshold} onChange={(e) => set('pos_cash_difference_threshold', e.target.value)} /></Field>
              <Field label="مدة الاسترجاع (أيام)"><Input ltr inputMode="numeric" value={String(f.pos_return_days)} onChange={(e) => set('pos_return_days', Number(e.target.value.replace(/\D/g, '')))} /></Field>
            </div>
          </Card>
          <Card title="التكاملات" pad>
            <div className="stack">
              <div className="row"><strong>UPayments</strong>
                {integ.data?.upayments.configured ? <Pill tone="green">متصل</Pill> : <Pill tone="red">غير مضبوط</Pill>}
                {integ.data && <Pill tone={integ.data.upayments.mode === 'live' ? 'blue' : 'amber'}>{integ.data.upayments.mode === 'live' ? 'حقيقي' : 'تجريبي'}</Pill>}
              </div>
              <div className="small muted">رابط الإشعارات (Webhook) لإضافته في لوحة UPayments:</div>
              <code className="num small" style={{ background: 'var(--paper-100)', padding: 8, borderRadius: 6, wordBreak: 'break-all' }}>{integ.data?.upayments.webhook_url}</code>
              <hr style={{ border: 0, borderTop: '1px solid var(--paper-200)', width: '100%' }} />
              <div className="row"><strong>Mailgun</strong>{integ.data?.mailgun.configured ? <Pill tone="green">متصل</Pill> : <Pill tone="red">غير مضبوط</Pill>}</div>
              <div className="small muted num">{integ.data?.mailgun.domain} · {integ.data?.mailgun.region} · {integ.data?.mailgun.from}</div>
              <div className="row">
                <Input ltr type="email" placeholder="بريد لإرسال رسالة تجريبية" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
                <Button variant="outline" loading={test.isPending} disabled={!testTo} onClick={() => test.mutate()}>إرسال تجريبي</Button>
              </div>
              <div className="small muted">المفاتيح محفوظة في ملف ‎.env‎ على الخادم وليست في قاعدة البيانات.</div>
            </div>
          </Card>
        </div>
        <Card title="مناطق التوصيل في الكويت" pad>
          <div className="stack">
            <span className="small muted">اكتب مناطق كل محافظة مفصولة بفاصلة.</span>
            {f.governorates.map((g) => (
              <Field key={g.name} label={g.name}>
                <Textarea rows={2} value={areas[g.name] ?? ''} onChange={(e) => setAreas({ ...areas, [g.name]: e.target.value })} style={{ minHeight: 56 }} />
              </Field>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
