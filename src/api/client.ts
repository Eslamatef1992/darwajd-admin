const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
import { t } from '../i18n';
const TOKEN_KEY = 'darwajd.token';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
  /** Field errors from the API's validation_error response, keyed by field path. */
  fieldErrors(): Record<string, string> {
    if (this.code !== 'validation_error' || !Array.isArray(this.details)) return {};
    return Object.fromEntries((this.details as { path: string; message: string }[]).map((d) => [d.path, d.message]));
  }
}

/** "Remember me" keeps the token across browser restarts; otherwise it lasts for this browser session. */
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY),
  set: (t: string, remember = true) => {
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
    (remember ? sessionStorage : localStorage).removeItem(TOKEN_KEY);
  },
  clear: () => { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); },
};

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

type Query = Record<string, string | number | boolean | undefined | null>;

export function qs(params: Query = {}): string {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') s.set(k, String(v));
  const out = s.toString();
  return out ? `?${out}` : '';
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; query?: Query; raw?: boolean } = {}): Promise<T> {
  const token = tokenStore.get();
  const isForm = opts.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}${qs(opts.query)}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opts.body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: opts.body ? (isForm ? (opts.body as FormData) : JSON.stringify(opts.body)) : undefined,
    });
  } catch {
    throw new ApiError(0, 'network_error', t('تعذر الاتصال بالخادم. تحقق من الإنترنت.'));
  }
  if (res.status === 401 && token) onUnauthorized?.();
  if (res.status === 204) return undefined as T;
  if (opts.raw) {
    if (!res.ok) throw new ApiError(res.status, 'http_error', `HTTP ${res.status}`);
    return res as unknown as T;
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = body?.error ?? {};
    throw new ApiError(res.status, e.code ?? 'http_error', translateError(e.code, e.message), e.details);
  }
  return body as T;
}

/** Arabic messages for the API error codes staff will actually see. */
const errorText: Record<string, string> = {
  invalid_credentials: t('البريد الإلكتروني أو كلمة المرور غير صحيحة'),
  account_disabled: t('هذا الحساب موقوف'),
  unauthenticated: t('انتهت الجلسة، الرجاء تسجيل الدخول مجدداً'),
  forbidden: t('ليست لديك صلاحية لهذا الإجراء'),
  validation_error: t('بعض الحقول غير صحيحة'),
  insufficient_stock: t('الكمية المتوفرة لا تكفي'),
  invalid_transition: t('لا يمكن نقل الطلب إلى هذه الحالة'),
  duplicate: t('هذه القيمة مستخدمة من قبل'),
  in_use: t('لا يمكن الحذف لأن السجل مستخدم'),
  last_admin: t('لا يمكن إزالة آخر مدير نشط'),
  session_already_open: t('لديك جلسة بيع مفتوحة بالفعل'),
  no_open_session: t('افتح جلسة بيع أولاً'),
  payment_mismatch: t('مجموع الدفعات لا يساوي الإجمالي'),
  card_reference_required: t('أدخل رقم مرجع جهاز كي نت'),
  cash_short: t('المبلغ النقدي المستلم أقل من المطلوب'),
  invalid_token: t('رابط إعادة التعيين غير صالح أو منتهي'),
  return_window_passed: t('انتهت مدة الاسترجاع لهذه الفاتورة'),
  return_too_many: t('الكمية المرتجعة أكبر من المتاح'),
  payments_not_configured: t('مفاتيح Tap غير مضبوطة. أضفها من الإعدادات'),
  payment_gateway_error: t('رفضت Tap العملية'),
  invalid_key: t('رفضت Tap هذا المفتاح. تأكد من نسخه كاملاً'),
  missing_key: t('أضف مفتاح هذا الوضع قبل التبديل إليه'),
  invalid_amount: t('المبلغ غير صحيح'),
  coupon_used: t('تم استخدام الكوبون، قم بإيقافه بدلاً من حذفه'),
  invalid_file_type: t('الصور المسموحة: JPG أو PNG أو WebP'),
};

function translateError(code?: string, fallback?: string): string {
  return (code && errorText[code]) || fallback || t('حدث خطأ غير متوقع');
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
