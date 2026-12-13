import type { OrderStatus, PaymentStatus } from '../api/types';

/** KWD with 3 decimals, e.g. "2.900 د.ك". Values arrive from the API as strings. */
export function kwd(value: string | number | null | undefined, withUnit = true): string {
  const n = Number(value ?? 0);
  const s = n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  return withUnit ? `${s} د.ك` : s;
}

/** Fils (integer) helpers so POS cart maths stays exact. */
export const toFils = (v: string | number | null | undefined) => Math.round(Number(v ?? 0) * 1000);
export const fromFils = (f: number) => (f / 1000).toFixed(3);

const tz = 'Asia/Kuwait';
export function dateTime(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleString('ar-KW-u-nu-latn', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function dateOnly(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleDateString('ar-KW-u-nu-latn', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' });
}
export function timeOnly(v: string | null | undefined): string {
  if (!v) return '';
  return new Date(v).toLocaleTimeString('ar-KW-u-nu-latn', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
}

type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gray';

export const orderStatus: Record<OrderStatus, { label: string; tone: Tone }> = {
  pending_payment: { label: 'بانتظار الدفع', tone: 'amber' },
  payment_failed: { label: 'فشل الدفع', tone: 'red' },
  paid: { label: 'مدفوع', tone: 'blue' },
  processing: { label: 'قيد التجهيز', tone: 'blue' },
  shipped: { label: 'مع المندوب', tone: 'amber' },
  delivered: { label: 'تم التوصيل', tone: 'green' },
  cancelled: { label: 'ملغي', tone: 'gray' },
  refunded: { label: 'مسترجع', tone: 'gray' },
};

export const paymentStatus: Record<PaymentStatus, { label: string; tone: Tone }> = {
  pending: { label: 'معلق', tone: 'amber' },
  paid: { label: 'مدفوع', tone: 'green' },
  failed: { label: 'فشل', tone: 'red' },
  refunded: { label: 'مسترجع', tone: 'gray' },
  partially_refunded: { label: 'مسترجع جزئياً', tone: 'amber' },
};

export const paymentMethod: Record<string, string> = {
  knet: 'كي نت', cc: 'بطاقة ائتمان', 'apple-pay': 'Apple Pay', 'google-pay': 'Google Pay', 'samsung-pay': 'Samsung Pay',
  cash: 'نقداً', card: 'بطاقة (كي نت)', split: 'نقداً + بطاقة',
};

export const providerLabel: Record<string, string> = { upayments: 'UPayments', cash: 'نقداً', card_terminal: 'جهاز كي نت' };

export const roleLabel = { admin: 'مدير', editor: 'محرر', sales: 'موظف مبيعات' } as const;

export const shelfLabel = { novels: 'روايات (أزرق)', poetry: 'شعر (بنفسجي)', self_development: 'تطوير الذات (برتقالي)', english: 'إنجليزي (أخضر)' } as const;

export const stockReason: Record<string, string> = {
  adjustment: 'تعديل جرد', restock: 'توريد', damaged: 'تالف', web_order: 'طلب من الموقع', order_cancel: 'إلغاء طلب',
  pos_sale: 'بيع في المعرض', pos_void: 'إلغاء بيع', pos_return: 'استرجاع في المعرض',
};

/** The price a customer pays: the sale price when it is set and lower than the list price. */
export function effectivePrice(b: { price: string; sale_price: string | null }): string {
  return b.sale_price && Number(b.sale_price) > 0 && Number(b.sale_price) < Number(b.price) ? b.sale_price : b.price;
}
