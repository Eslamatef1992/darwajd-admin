import type { OrderStatus, PaymentStatus } from '../api/types';
import { dateLocale, t } from '../i18n';

/** KWD with 3 decimals, e.g. "2.900 د.ك". Values arrive from the API as strings. */
export function kwd(value: string | number | null | undefined, withUnit = true): string {
  const n = Number(value ?? 0);
  const s = n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return withUnit ? t('{0} د.ك', s) : s;
}

/** Fils (integer) helpers so POS cart maths stays exact. */
export const toFils = (v: string | number | null | undefined) => Math.round(Number(v ?? 0) * 1000);
export const fromFils = (f: number) => (f / 1000).toFixed(3);

const tz = 'Asia/Kuwait';
export function dateTime(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleString(dateLocale, { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function dateOnly(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleDateString(dateLocale, { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' });
}
export function timeOnly(v: string | null | undefined): string {
  if (!v) return '';
  return new Date(v).toLocaleTimeString(dateLocale, { timeZone: tz, hour: '2-digit', minute: '2-digit' });
}

type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gray';

export const orderStatus: Record<OrderStatus, { label: string; tone: Tone }> = {
  pending_payment: { label: t('بانتظار الدفع'), tone: 'amber' },
  payment_failed: { label: t('فشل الدفع'), tone: 'red' },
  paid: { label: t('مدفوع'), tone: 'blue' },
  processing: { label: t('قيد التجهيز'), tone: 'blue' },
  shipped: { label: t('مع المندوب'), tone: 'amber' },
  delivered: { label: t('تم التوصيل'), tone: 'green' },
  cancelled: { label: t('ملغي'), tone: 'gray' },
  refunded: { label: t('مسترجع'), tone: 'gray' },
};

export const paymentStatus: Record<PaymentStatus, { label: string; tone: Tone }> = {
  pending: { label: t('معلق'), tone: 'amber' },
  paid: { label: t('مدفوع'), tone: 'green' },
  failed: { label: t('فشل'), tone: 'red' },
  refunded: { label: t('مسترجع'), tone: 'gray' },
  partially_refunded: { label: t('مسترجع جزئياً'), tone: 'amber' },
};

export const paymentMethod: Record<string, string> = {
  knet: t('كي نت'), cc: t('بطاقة ائتمان'), 'apple-pay': 'Apple Pay', 'google-pay': 'Google Pay', 'samsung-pay': 'Samsung Pay',
  cash: t('نقداً'), card: t('بطاقة (كي نت)'), split: t('نقداً + بطاقة'),
};

export const providerLabel: Record<string, string> = { tap: 'Tap', upayments: 'UPayments', cash: t('نقداً'), card_terminal: t('جهاز كي نت') };

export const roleLabel = { admin: t('مدير'), editor: t('محرر'), sales: t('موظف مبيعات') } as const;

export const shelfLabel = { novels: t('روايات (أزرق)'), poetry: t('شعر (بنفسجي)'), self_development: t('تطوير الذات (برتقالي)'), english: t('إنجليزي (أخضر)') } as const;

export const stockReason: Record<string, string> = {
  adjustment: t('تعديل جرد'), restock: t('توريد'), damaged: t('تالف'), web_order: t('طلب من الموقع'), order_cancel: t('إلغاء طلب'),
  pos_sale: t('بيع في المعرض'), pos_void: t('إلغاء بيع'), pos_return: t('استرجاع في المعرض'),
};

/** The price a customer pays: the sale price when it is set and lower than the list price. */
export function effectivePrice(b: { price: string; sale_price: string | null }): string {
  return b.sale_price && Number(b.sale_price) > 0 && Number(b.sale_price) < Number(b.price) ? b.sale_price : b.price;
}
