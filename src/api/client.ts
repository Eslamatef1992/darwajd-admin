const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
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

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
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
    throw new ApiError(0, 'network_error', 'تعذر الاتصال بالخادم. تحقق من الإنترنت.');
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
  invalid_credentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  account_disabled: 'هذا الحساب موقوف',
  unauthenticated: 'انتهت الجلسة، الرجاء تسجيل الدخول مجدداً',
  forbidden: 'ليست لديك صلاحية لهذا الإجراء',
  validation_error: 'بعض الحقول غير صحيحة',
  insufficient_stock: 'الكمية المتوفرة لا تكفي',
  invalid_transition: 'لا يمكن نقل الطلب إلى هذه الحالة',
  duplicate: 'هذه القيمة مستخدمة من قبل',
  in_use: 'لا يمكن الحذف لأن السجل مستخدم',
  last_admin: 'لا يمكن إزالة آخر مدير نشط',
  session_already_open: 'لديك جلسة بيع مفتوحة بالفعل',
  no_open_session: 'افتح جلسة بيع أولاً',
  payment_mismatch: 'مجموع الدفعات لا يساوي الإجمالي',
  card_reference_required: 'أدخل رقم مرجع جهاز كي نت',
  cash_short: 'المبلغ النقدي المستلم أقل من المطلوب',
  invalid_token: 'رابط إعادة التعيين غير صالح أو منتهي',
  return_window_passed: 'انتهت مدة الاسترجاع لهذه الفاتورة',
  return_too_many: 'الكمية المرتجعة أكبر من المتاح',
  upayments_not_configured: 'مفتاح UPayments غير مضبوط على الخادم',
  upayments_error: 'رفضت UPayments العملية',
  invalid_amount: 'المبلغ غير صحيح',
  coupon_used: 'تم استخدام الكوبون، قم بإيقافه بدلاً من حذفه',
  invalid_file_type: 'الصور المسموحة: JPG أو PNG أو WebP',
};

function translateError(code?: string, fallback?: string): string {
  return (code && errorText[code]) || fallback || 'حدث خطأ غير متوقع';
}

export interface Page<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}
