export type Role = 'admin' | 'editor' | 'sales';
export interface User { id: number; name: string; email: string; role: Role; pos_country?: string | null }

export type OrderStatus = 'pending_payment' | 'payment_failed' | 'paid' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';

export interface OrderRow {
  id: number; number: string; channel: 'web' | 'pos'; status: OrderStatus; payment_status: PaymentStatus;
  payment_method: string | null; total: string; customer_name: string | null; customer_phone: string | null;
  created_at: string; item_count: number; currency?: string; country?: string;
}
export interface OrderItem { id: number; book_id: number | null; title: string; unit_price: string; quantity: number; line_discount: string; line_total: string; returned_quantity: number; cover_url?: string | null; isbn?: string | null }
export interface Payment { id: number; provider: 'tap' | 'upayments' | 'cash' | 'card_terminal'; method: string | null; amount: string; cash_given: string | null; status: string; track_id: string | null; payment_id: string | null; reference: string | null; created_at: string }
export interface OrderEvent { id: number; type: string; from_status: string | null; to_status: string | null; note: string | null; admin_name: string | null; created_at: string }
export interface Address { governorate: string; area: string; block: string; street: string; avenue?: string; house: string; floor?: string; flat?: string; notes?: string }
export interface OrderDetail extends Omit<OrderRow, 'item_count'> {
  invoice_number: string | null; customer_email: string | null; customer_id: number | null; shipping_address: Address | null;
  subtotal: string; discount: string; delivery_fee: string; refunded_total: string; coupon_code: string | null; notes: string | null;
  pos_session_id: number | null; stock_conflict: number; items: OrderItem[]; payments: Payment[];
  refunds: { id: number; method: string; amount: string; reason: string | null; created_at: string }[]; events: OrderEvent[];
  change_due?: string; duplicate?: boolean;
}

export type ShelfColor = 'novels' | 'poetry' | 'self_development' | 'english';
export interface Book {
  id: number; title_ar: string; title_en: string | null; slug: string; author_id: number | null; category_id: number | null;
  isbn: string | null; price: string; sale_price: string | null; stock: number; low_stock_threshold: number;
  cover_url: string | null; format: string | null; pages: number | null; description: string | null; status: 'draft' | 'published';
  author_name?: string | null; category_name?: string | null; shelf_color?: ShelfColor | null; created_at: string;
  is_bestseller?: number | boolean; is_new_arrival?: number | boolean; is_offer?: number | boolean;
  price_sar?: string | null; price_aed?: string | null; price_qar?: string | null; price_bhd?: string | null; price_omr?: string | null;
  sale_price_sar?: string | null; sale_price_aed?: string | null; sale_price_qar?: string | null; sale_price_bhd?: string | null; sale_price_omr?: string | null;
  published_year?: number | null;
  /** Book page: two sample pages, the quote banner, and the edition card. */
  sample_page_1_url?: string | null; sample_page_2_url?: string | null;
  quote_ar?: string | null; quote_en?: string | null; quote_image_url?: string | null;
  publisher?: string | null; edition?: string | null; dimensions?: string | null; language?: string | null; tags?: string | null;
}
export interface Banner {
  id: number; placement: 'hero' | 'quote'; book_id: number | null; book_title?: string | null; book_cover?: string | null; book_status?: string | null;
  eyebrow_ar: string | null; eyebrow_en: string | null; title_ar: string | null; title_en: string | null; text_ar: string | null; text_en: string | null;
  image_url: string | null; button_ar: string | null; button_en: string | null; link_url: string | null; sort_order: number; active: number | boolean;
}
export interface Author { id: number; name_ar: string; name_en: string | null; slug: string; bio: string | null; photo_url: string | null; book_count?: number }
export interface Category { id: number; name_ar: string; name_en: string | null; slug: string; shelf_color: ShelfColor; banner_url: string | null; sort_order: number; book_count?: number }
export interface StockMovement { id: number; change: number; stock_after: number; reason: string; note: string | null; admin_name: string | null; order_number: string | null; order_id: number | null; created_at: string }

export interface Customer { id: number; name: string | null; email: string | null; phone: string | null; is_guest: number | boolean; created_at: string; order_count?: number; total_spent?: string }
export interface Coupon { id: number; code: string; type: 'percent' | 'fixed'; value: string; min_order: string; usage_limit: number | null; used_count: number; starts_at: string | null; ends_at: string | null; is_active: number | boolean; state?: 'active' | 'inactive' | 'expired' | 'used_up' | 'scheduled';
  /** Spend tiers: the highest tier the order reaches applies. Null for a single-value coupon. */
  tiers?: CouponTier[] | null;
  /** new_customers: first order, sent in the welcome email. reviewers: emailed after a review, once per customer. */
  audience?: 'all' | 'new_customers' | 'reviewers' }
export interface CouponTier { min_order: string; value: string }
export interface AdminUser { id: number; name: string; email: string; role: Role; is_active: number | boolean; last_login_at: string | null; created_at: string; pos_country?: string | null }

export interface Settings {
  store_name: string; delivery_fee: string; free_shipping_threshold: string; whatsapp_number: string; instagram_url: string; contact_email?: string;
  default_low_stock_threshold: number; pos_cash_difference_threshold: string; pos_return_days: number;
  governorates: { name: string; areas: string[] }[];
  governorate_fees?: Record<string, string>;
  area_fees?: Record<string, string>;
  /** Units of each GCC currency per 1 KWD, for showing prices on the website (orders are charged in KWD). */
  currency_rates?: Record<string, number | string>;
}

export interface PosSession {
  id: number; admin_user_id: number; location: string; opening_float: string; status: 'open' | 'closed'; opened_at: string; closed_at: string | null;
  expected_cash: string | null; counted_cash: string | null; card_total: string | null; difference: string | null;
  sale_count?: number; sales_total?: string; cash_sales?: string; card_sales?: string; cash_refunds?: string; card_refunds?: string;
  cashier_name?: string; notes?: string | null; country?: string; currency?: string; fx_rate?: string; over_threshold?: boolean; top_books?: { title: string; quantity: string }[];
}
