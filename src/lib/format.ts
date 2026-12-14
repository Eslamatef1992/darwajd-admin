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

/** GCC countries the POS can sell in (same table as the API's src/lib/gcc.ts). */
export const gccCountries = {
  KW: { currency: 'KWD', col: null, decimals: 3, name: t('الكويت') },
  SA: { currency: 'SAR', col: 'price_sar', decimals: 2, name: t('السعودية') },
  AE: { currency: 'AED', col: 'price_aed', decimals: 2, name: t('الإمارات') },
  QA: { currency: 'QAR', col: 'price_qar', decimals: 2, name: t('قطر') },
  BH: { currency: 'BHD', col: 'price_bhd', decimals: 3, name: t('البحرين') },
  OM: { currency: 'OMR', col: 'price_omr', decimals: 3, name: t('عُمان') },
} as const;
export type GccCountry = keyof typeof gccCountries;
export const gccCodes = Object.keys(gccCountries) as GccCountry[];
const decimalsOf = (currency: string) => Object.values(gccCountries).find((c) => c.currency === currency)?.decimals ?? 3;

/** An amount in any GCC currency: "2.900 د.ك" for KWD, "45.00 SAR" for the others. */
export function money(value: string | number | null | undefined, currency: string | null | undefined = 'KWD', withUnit = true): string {
  const cur = currency || 'KWD';
  if (cur === 'KWD') return kwd(value, withUnit);
  const d = decimalsOf(cur);
  const s = Number(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  // Isolated left-to-right so "45.00 SAR" keeps its order inside Arabic text.
  return `\u2066${withUnit ? `${s} ${cur}` : s}\u2069`;
}

/** Short unit label for a currency, for input labels. */
export const currencyUnit = (currency: string | null | undefined) => (!currency || currency === 'KWD' ? t('د.ك') : currency);

/** Input placeholder with the currency's decimals ("0.000" or "0.00"). */
export const zeroFor = (currency: string | null | undefined) => (decimalsOf(currency || 'KWD') === 2 ? '0.00' : '0.000');

/**
 * Selling price of one copy in the country's currency, in thousandths. Mirrors the API: the country's own
 * price (and its sale price) when the admin set one, else the KWD price converted at the session's rate.
 */
export function countryUnitFils(book: { price: string; sale_price: string | null }, country: GccCountry | string | null | undefined, rate: number): number {
  const b = book as unknown as Record<string, string | null>;
  const kwdEffective = toFils(effectivePrice(book));
  const c = gccCountries[(country || 'KW') as GccCountry] ?? gccCountries.KW;
  if (!c.col) return kwdEffective;
  const own = toFils(b[c.col]);
  if (own > 0) {
    const ownSale = toFils(b[`sale_${c.col}`]);
    return ownSale > 0 && ownSale < own ? ownSale : own;
  }
  const step = 10 ** (3 - c.decimals);
  return Math.round(Math.round(kwdEffective * rate) / step) * step;
}
