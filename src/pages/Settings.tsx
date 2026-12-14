import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Settings } from '../api/types';
import { Button, Card, Field, Input, PageHeader, Pill, Textarea, useToast } from '../components/ui';
import { isEn, t } from '../i18n';
import { kwd } from '../lib/format';
import { areaEn, governorateEn, kuwaitGovernorates } from '../lib/kuwait';

interface TapStatus { configured: boolean; mode: 'test' | 'live'; test_key: string | null; live_key: string | null }

interface Integrations {
  tap: TapStatus & { webhook_url: string };
  mailgun: { configured: boolean; domain: string; from: string; region: string };
}

const currencies: [string, string][] = [['SAR', 'ريال سعودي'], ['AED', 'درهم إماراتي'], ['QAR', 'ريال قطري'], ['BHD', 'دينار بحريني'], ['OMR', 'ريال عُماني']];

/** Drops empty fee fields so those areas fall back to the wider fee. */
const compact = (m?: Record<string, string>) => Object.fromEntries(Object.entries(m ?? {}).map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v !== ''));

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
      setAreas(Object.fromEntries(data.governorates.map((g) => [g.name, g.areas.join(t('، '))])));
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () => api<Settings>('/admin/settings', { method: 'PUT', body: { ...f, governorate_fees: compact(f!.governorate_fees), area_fees: compact(f!.area_fees), governorates: f!.governorates.map((g) => ({ name: g.name, areas: (areas[g.name] ?? '').split(/[،,\n]/).map((s) => s.trim()).filter(Boolean) })) } }),
    onSuccess: (s) => { qc.setQueryData(['settings'], s); toast(t('تم حفظ الإعدادات')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const test = useMutation({
    mutationFn: () => api<{ sent: boolean }>('/admin/settings/integrations/mailgun/test', { body: { to: testTo } }),
    onSuccess: () => toast(t('أُرسل بريد تجريبي، تحقق من صندوق الوارد')),
    onError: () => toast(t('فشل الإرسال. تحقق من مفتاح Mailgun والنطاق على الخادم'), 'error'),
  });

  if (!f) return <div className="skeleton" style={{ height: 400 }} />;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF({ ...f, [k]: v });

  return (
    <>
      <PageHeader title={t('إعدادات المتجر')} actions={<Button loading={save.isPending} onClick={() => (f.governorates.some((g) => !String(f.governorate_fees?.[g.name] ?? '').trim()) ? toast(t('اكتب رسوم التوصيل لكل محافظة قبل الحفظ'), 'error') : save.mutate())}>{t('حفظ الإعدادات')}</Button>} />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Card title={t('المتجر والتوصيل')} pad>
            <div className="grid-2">
              <Field label={t('اسم المتجر')}><Input value={f.store_name} onChange={(e) => set('store_name', e.target.value)} /></Field>
              <Field label={t('بريد استلام رسائل تواصل معنا')} hint={t('تصل كل رسالة إلى هذا البريد وتظهر أيضاً في صفحة الرسائل. لأكثر من بريد افصل بينها بفاصلة.')}><Input ltr type="text" value={f.contact_email ?? ''} onChange={(e) => set('contact_email', e.target.value)} placeholder="name@example.com" /></Field>
              <Field label={t('رقم واتساب')}><Input ltr value={f.whatsapp_number} onChange={(e) => set('whatsapp_number', e.target.value)} placeholder="+965" /></Field>
              <Field label={t('توصيل مجاني للطلبات من (د.ك)')}><Input ltr inputMode="decimal" value={f.free_shipping_threshold} onChange={(e) => set('free_shipping_threshold', e.target.value)} /></Field>
              <Field label={t('حساب إنستغرام')}><Input ltr value={f.instagram_url} onChange={(e) => set('instagram_url', e.target.value)} /></Field>
              <Field label={t('حد المخزون المنخفض الافتراضي')}><Input ltr inputMode="numeric" value={String(f.default_low_stock_threshold)} onChange={(e) => set('default_low_stock_threshold', Number(e.target.value.replace(/\D/g, '')))} /></Field>
            </div>
          </Card>
          <Card title={t('نقطة البيع في المعارض')} pad>
            <div className="grid-2">
              <Field label={t('تنبيه فرق النقد عند الإغلاق أكبر من (د.ك)')}><Input ltr inputMode="decimal" value={f.pos_cash_difference_threshold} onChange={(e) => set('pos_cash_difference_threshold', e.target.value)} /></Field>
              <Field label={t('مدة الاسترجاع (أيام)')}><Input ltr inputMode="numeric" value={String(f.pos_return_days)} onChange={(e) => set('pos_return_days', Number(e.target.value.replace(/\D/g, '')))} /></Field>
            </div>
          </Card>
          <Card title={t('أسعار صرف العملات للعرض')} pad>
            <p className="small muted" style={{ marginTop: 0 }}>{t('كم يساوي ١ د.ك بكل عملة. يستخدمها الموقع لعرض الأسعار لزوار الخليج (الدفع على الموقع بالدينار)، وتستخدمها نقطة البيع لتحويل سعر أي كتاب ليس له سعر خاص بالدولة. يجب تعبئتها قبل فتح جلسة بيع في دولة أخرى.')}</p>
            <div className="grid-2">
              {currencies.map(([code, label]) => (
                <Field key={code} label={`${t(label)} (${code})`}>
                  <Input ltr inputMode="decimal" value={String(f.currency_rates?.[code] ?? '')}
                    onChange={(e) => set('currency_rates', { ...(f.currency_rates ?? {}), [code]: e.target.value })} />
                </Field>
              ))}
            </div>
          </Card>
          {integ.data && <TapCard status={integ.data.tap} webhook={integ.data.tap.webhook_url} />}
          <Card title={t('التكاملات')} pad>
            <div className="stack">
              <div className="row"><strong>Mailgun</strong>{integ.data?.mailgun.configured ? <Pill tone="green">{t('متصل')}</Pill> : <Pill tone="red">{t('غير مضبوط')}</Pill>}</div>
              <div className="small muted num">{integ.data?.mailgun.domain} · {integ.data?.mailgun.region} · {integ.data?.mailgun.from}</div>
              <div className="row">
                <Input ltr type="email" placeholder={t('بريد لإرسال رسالة تجريبية')} value={testTo} onChange={(e) => setTestTo(e.target.value)} />
                <Button variant="outline" loading={test.isPending} disabled={!testTo} onClick={() => test.mutate()}>{t('إرسال تجريبي')}</Button>
              </div>
              <div className="small muted">{t('مفتاح Mailgun محفوظ في ملف ‎.env‎ على الخادم.')}</div>
            </div>
          </Card>
        </div>
        <Card title={t('مناطق ورسوم التوصيل في الكويت')} pad>
          <div className="stack">
            <span className="small muted">{t('لكل محافظة رسوم توصيل، ويمكن تحديد رسوم مختلفة لأي منطقة. اترك رسوم المنطقة فارغة لتأخذ رسوم محافظتها.')}</span>
            {f.governorates.map((g) => {
              const builtIn = kuwaitGovernorates.find((k) => k.ar === g.name)?.areas.map(([ar]) => ar) ?? [];
              const extra = (areas[g.name] ?? '').split(/[،,\n]/).map((s) => s.trim()).filter(Boolean);
              const all = [...new Set([...builtIn, ...extra])];
              const govFee = f.governorate_fees?.[g.name] ?? '';
              const setFees = (k: 'governorate_fees' | 'area_fees', name: string, v: string) => setF({ ...f, [k]: { ...(f[k] ?? {}), [name]: v } });
              const custom = all.filter((a) => (f.area_fees?.[a] ?? '') !== '').length;
              return (
                <details key={g.name} className="fee-group">
                  <summary>
                    <strong>{isEn ? governorateEn(g.name) : g.name}</strong>
                    <span className="small muted">{t('{0} منطقة', all.length)}{custom > 0 && t(' · {0} برسوم خاصة', custom)}</span>
                    {govFee !== '' ? <span className="num small">{kwd(govFee)}</span> : <span className="small" style={{ color: 'var(--red)' }}>{t('حدد الرسوم')}</span>}
                  </summary>
                  <div className="stack" style={{ paddingTop: 12 }}>
                    <Field label={t('رسوم التوصيل لمحافظة {0} (د.ك)', isEn ? governorateEn(g.name) : g.name)}>
                      <Input ltr inputMode="decimal" value={govFee} invalid={govFee === ''} placeholder="0.000" onChange={(e) => setFees('governorate_fees', g.name, e.target.value)} />
                    </Field>
                    <div className="fee-grid">
                      {all.map((a) => (
                        <label key={a} className="fee-row">
                          <span>{isEn ? areaEn(a) : a}</span>
                          <Input ltr inputMode="decimal" value={f.area_fees?.[a] ?? ''} placeholder={govFee} onChange={(e) => setFees('area_fees', a, e.target.value)} aria-label={t('رسوم توصيل {0}', a)} />
                        </label>
                      ))}
                    </div>
                    <Field label={t('مناطق إضافية غير موجودة في القائمة')} hint={t('اكتبها مفصولة بفاصلة، ثم احفظ لتظهر هنا وفي الموقع.')}>
                      <Textarea rows={2} value={areas[g.name] ?? ''} onChange={(e) => setAreas({ ...areas, [g.name]: e.target.value })} style={{ minHeight: 56 }} />
                    </Field>
                  </div>
                </details>
              );
            })}
          </div>
        </Card>
      </div>
    </>
  );
}

/**
 * Tap Payments keys. Secret keys are sent once to the server, checked with Tap and stored encrypted;
 * the page only ever shows a masked hint of the saved key.
 */
function TapCard({ status, webhook }: { status: TapStatus; webhook: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [mode, setMode] = useState<'test' | 'live'>(status.mode);
  const [testKey, setTestKey] = useState('');
  const [liveKey, setLiveKey] = useState('');
  useEffect(() => setMode(status.mode), [status.mode]);

  const save = useMutation({
    mutationFn: () => api<TapStatus>('/admin/settings/integrations/tap', { method: 'PUT', body: { mode, test_secret_key: testKey.trim(), live_secret_key: liveKey.trim() } }),
    onSuccess: () => { setTestKey(''); setLiveKey(''); qc.invalidateQueries({ queryKey: ['integrations'] }); toast(t('تم حفظ إعدادات الدفع')); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  const check = useMutation({
    mutationFn: () => api<{ ok: boolean }>('/admin/settings/integrations/tap/test', { body: {} }),
    onSuccess: () => toast(t('الاتصال بـ Tap يعمل')),
    onError: (e: ApiError) => toast(e.message || t('رفضت Tap هذا المفتاح. تأكد من نسخه كاملاً'), 'error'),
  });
  const dirty = mode !== status.mode || testKey.trim() !== '' || liveKey.trim() !== '';

  return (
    <Card title={t('الدفع الإلكتروني (Tap)')} pad>
      <div className="stack">
        <div className="row">
          {status.configured ? <Pill tone="green">{t('متصل')}</Pill> : <Pill tone="red">{t('غير مضبوط')}</Pill>}
          <Pill tone={status.mode === 'live' ? 'blue' : 'amber'}>{status.mode === 'live' ? t('حقيقي') : t('تجريبي')}</Pill>
        </div>
        <Field label={t('الوضع')}>
          <div className="row" role="radiogroup">
            <Button variant={mode === 'test' ? 'primary' : 'outline'} size="sm" onClick={() => setMode('test')} aria-pressed={mode === 'test'}>{t('تجريبي (Sandbox)')}</Button>
            <Button variant={mode === 'live' ? 'primary' : 'outline'} size="sm" onClick={() => setMode('live')} aria-pressed={mode === 'live'}>{t('حقيقي (Live)')}</Button>
          </div>
        </Field>
        <Field label={t('المفتاح السري التجريبي')} hint={status.test_key ? <>{t('المحفوظ:')} <bdi dir="ltr" className="num">{status.test_key}</bdi> {t('اتركه فارغاً للإبقاء عليه.')}</> : <>{t('يبدأ بـ')} <bdi dir="ltr" className="num">sk_test_</bdi></>}>
          <Input ltr type="password" autoComplete="off" placeholder="sk_test_…" value={testKey} onChange={(e) => setTestKey(e.target.value)} />
        </Field>
        <Field label={t('المفتاح السري الحقيقي')} hint={status.live_key ? <>{t('المحفوظ:')} <bdi dir="ltr" className="num">{status.live_key}</bdi> {t('اتركه فارغاً للإبقاء عليه.')}</> : <>{t('يبدأ بـ')} <bdi dir="ltr" className="num">sk_live_</bdi></>}>
          <Input ltr type="password" autoComplete="off" placeholder="sk_live_…" value={liveKey} onChange={(e) => setLiveKey(e.target.value)} />
        </Field>
        {mode === 'live' && status.mode !== 'live' && <div className="banner amber">{t('في الوضع الحقيقي تُخصم المبالغ فعلاً من بطاقات العملاء.')}</div>}
        <div className="row">
          <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>{t('حفظ')}</Button>
          <Button variant="outline" loading={check.isPending} disabled={!status.configured} onClick={() => check.mutate()}>{t('اختبار الاتصال')}</Button>
        </div>
        <div className="small muted">{t('من لوحة Tap: goSell > API Credentials. المفاتيح تُحفظ مشفّرة على الخادم ولا تظهر هنا بعد الحفظ.')}</div>
        <div className="small muted">{t('رابط الإشعارات (Webhook) يُرسل تلقائياً مع كل عملية دفع:')}</div>
        <code className="num small" style={{ background: 'var(--paper-100)', padding: 8, borderRadius: 6, wordBreak: 'break-all' }} dir="ltr">{webhook}</code>
      </div>
    </Card>
  );
}
