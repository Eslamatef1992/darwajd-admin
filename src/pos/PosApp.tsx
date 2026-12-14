import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type Page } from '../api/client';
import type { Book, Category, OrderDetail, OrderRow, PosSession, Settings } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BookCover, Button, Empty, Field, Input, Modal, Pill, Select, Textarea, LangToggle, useToast } from '../components/ui';
import { countryUnitFils, currencyUnit, fromFils, gccCodes, gccCountries, money, orderStatus, timeOnly, toFils, zeroFor, type GccCountry } from '../lib/format';
import { enqueue, fetchCatalogue, getQueue, isNetworkError, loadCatalogue, newClientId, saveCatalogue, syncQueue, type QueuedSale, type SalePayload } from './offline';
import { PaymentModal } from './PaymentModal';
import { printReceipt, Receipt } from './Receipt';
import './pos.css';
import { t } from '../i18n';

/* ---------- Connection + queue state ---------- */

function useConnection() {
  const [online, setOnline] = useState(navigator.onLine);
  const [queue, setQueue] = useState<QueuedSale[]>(getQueue);
  const [justSynced, setJustSynced] = useState(0);

  const sync = useCallback(async () => {
    if (!getQueue().length) return;
    const r = await syncQueue();
    if (r.synced) setJustSynced(r.synced);
  }, []);

  useEffect(() => {
    const up = () => { setOnline(true); void sync(); };
    const down = () => setOnline(false);
    const q = () => setQueue(getQueue());
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    window.addEventListener('pos-queue', q);
    const t = setInterval(() => { if (navigator.onLine) void sync(); }, 20_000);
    void sync();
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); window.removeEventListener('pos-queue', q); clearInterval(t); };
  }, [sync]);

  useEffect(() => {
    if (!justSynced) return;
    const t = setTimeout(() => setJustSynced(0), 5000);
    return () => clearTimeout(t);
  }, [justSynced]);

  return { online, setOnline, queue, justSynced, sync };
}

/* ---------- Session currency ---------- */

/** The open session's country, currency and rate. Every amount in the POS is in this currency. */
const pos = { country: 'KW' as string, currency: 'KWD', rate: 1 };
const fmt = (v: string | number | null | undefined, withUnit = true) => money(v, pos.currency, withUnit);

/* ---------- App ---------- */

export function PosApp() {
  const { user, logout } = useAuth();
  const conn = useConnection();
  const session = useQuery({ queryKey: ['pos', 'session'], queryFn: () => api<{ session: PosSession | null }>('/admin/pos/session/current'), retry: 1 });
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/admin/settings') });
  const [closing, setClosing] = useState(false);
  const s = session.data?.session ?? null;
  pos.country = s?.country ?? 'KW'; pos.currency = s?.currency ?? 'KWD'; pos.rate = Number(s?.fx_rate ?? 1) || 1;

  return (
    <div className="pos">
      <header className="pos-bar">
        <img src="/favicon.svg" width="32" height="32" alt="" />
        <span className="brand-name" style={{ fontFamily: 'var(--font-display)', color: 'var(--cream-200)' }}>{t('دار وجد')}</span>
        {s && <span className="small" style={{ color: 'var(--paper-200)' }}>{s.location} · {gccCountries[(s.country ?? 'KW') as GccCountry]?.name} ({s.currency ?? 'KWD'}) {t('· فُتحت')} {timeOnly(s.opened_at)}</span>}
        <span className="spacer" />
        <span className="small" style={{ color: 'var(--paper-200)' }}>{user?.name}</span>
        {user?.role !== 'sales' && <Link to="/" className="btn btn-outline btn-sm">{t('لوحة التحكم')}</Link>}
        {s && !closing && <Button variant="accent" size="sm" onClick={() => setClosing(true)}>{t('إغلاق الجلسة')}</Button>}
        <LangToggle variant="outline" />
        <Button variant="outline" size="sm" onClick={logout}>{t('خروج')}</Button>
      </header>
      <ConnectionBanner online={conn.online} queue={conn.queue} justSynced={conn.justSynced} onRetry={conn.sync} />
      {session.isLoading ? (
        <div className="pos-center"><span className="spinner" /></div>
      ) : session.error && !s ? (
        <div className="pos-center"><div className="banner red">{t('تعذر تحميل الجلسة. تحقق من الاتصال ثم')} <Button variant="ghost" size="sm" onClick={() => session.refetch()}>{t('أعد المحاولة')}</Button></div></div>
      ) : !s ? (
        <OpenSession />
      ) : closing ? (
        <CloseSession session={s} queueCount={conn.queue.length} onCancel={() => setClosing(false)} onClosed={() => setClosing(false)} />
      ) : (
        <SellScreen session={s} settings={settings.data} onOffline={() => conn.setOnline(false)} />
      )}
    </div>
  );
}

function ConnectionBanner({ online, queue, justSynced, onRetry }: { online: boolean; queue: QueuedSale[]; justSynced: number; onRetry: () => void }) {
  const failed = queue.filter((q) => q.error);
  if (!online) {
    return <div className="pos-banner banner amber" style={{ borderRadius: 0 }}><strong>{t('لا يوجد اتصال بالإنترنت.')}</strong> {t('يمكنك متابعة البيع، وستُرسل المبيعات تلقائياً عند عودة الاتصال.')}{queue.length > 0 && <> {t('بانتظار المزامنة:')} <span className="num">{queue.length}</span></>}</div>;
  }
  if (failed.length) {
    return <div className="pos-banner banner red" style={{ borderRadius: 0 }}>{t('تعذر حفظ')} <span className="num">{failed.length}</span> {t('من مبيعات وضع عدم الاتصال:')} {failed[0].error} <Button size="sm" variant="ghost" onClick={onRetry}>{t('إعادة المحاولة')}</Button></div>;
  }
  if (queue.length) {
    return <div className="pos-banner banner blue" style={{ borderRadius: 0 }}><span className="spinner" /> {t('جارٍ مزامنة')} <span className="num">{queue.length}</span> {t('عملية بيع…')} <Button size="sm" variant="ghost" onClick={onRetry}>{t('مزامنة الآن')}</Button></div>;
  }
  if (justSynced) {
    return <div className="pos-banner banner green" style={{ borderRadius: 0 }}>{t('تمت مزامنة')} <span className="num">{justSynced}</span> {t('عملية بيع بنجاح.')}</div>;
  }
  return <div />;
}

/* ---------- Open session ---------- */

function OpenSession() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const locked = user?.role === 'sales' && user.pos_country ? (user.pos_country as GccCountry) : null;
  const [location, setLocation] = useState(localStorage.getItem('darwajd.pos.location') ?? '');
  const [country, setCountry] = useState<GccCountry>(locked ?? (user?.pos_country as GccCountry) ?? (localStorage.getItem('darwajd.pos.country') as GccCountry) ?? 'KW');
  const [float, setFloat] = useState('');
  const c = locked ?? (gccCodes.includes(country) ? country : 'KW');
  const cur = gccCountries[c].currency;
  const m = useMutation({
    mutationFn: () => api<PosSession>('/admin/pos/sessions', { body: { location, country: c, opening_float: float || '0' } }),
    onSuccess: () => { localStorage.setItem('darwajd.pos.location', location); localStorage.setItem('darwajd.pos.country', c); qc.invalidateQueries({ queryKey: ['pos', 'session'] }); },
    onError: (e: ApiError) => { if (e.code === 'session_already_open') qc.invalidateQueries({ queryKey: ['pos', 'session'] }); },
  });
  return (
    <div className="pos-center">
      <form className="card card-pad pos-panel stack" onSubmit={(e: FormEvent) => { e.preventDefault(); m.mutate(); }}>
        <h1>{t('فتح جلسة بيع')}</h1>
        <p className="muted" style={{ margin: 0 }}>{t('اختر المعرض وأدخل النقد الموجود في الصندوق قبل البدء.')}</p>
        {m.error && <div className="banner red">{(m.error as ApiError).code === 'missing_rate' ? t('لم يُحدَّد سعر صرف {0} في الإعدادات. اطلب من المدير إضافته.', cur) : (m.error as ApiError).message}</div>}
        <Field label={t('المعرض أو الموقع')}><Input className="pos-search" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t('مثال: معرض الكويت الدولي للكتاب')} autoFocus /></Field>
        <Field label={t('دولة البيع')} hint={locked ? t('حدّد المدير دولة البيع لحسابك.') : t('تظهر أسعار هذه الدولة ويكون البيع والصندوق بعملتها.')}>
          <Select className="pos-search" value={c} disabled={!!locked} onChange={(e) => setCountry(e.target.value as GccCountry)}>
            {gccCodes.map((code) => <option key={code} value={code}>{gccCountries[code].name} ({gccCountries[code].currency})</option>)}
          </Select>
        </Field>
        <Field label={t('النقد الافتتاحي في الصندوق ({0})', currencyUnit(cur))}><Input ltr className="pos-search" inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} placeholder={zeroFor(cur)} /></Field>
        <Button type="submit" size="lg" loading={m.isPending} disabled={!location.trim()}>{t('فتح الجلسة وبدء البيع')}</Button>
      </form>
    </div>
  );
}

/* ---------- Sell ---------- */

interface CartLine { book: Book; quantity: number; discountFils: number }
const unitFils = (b: Book) => countryUnitFils(b, pos.country, pos.rate);

function SellScreen({ session, settings, onOffline }: { session: PosSession; settings?: Settings; onOffline: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const [books, setBooks] = useState<Book[]>(() => loadCatalogue().books);
  const [shelf, setShelf] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderDiscount, setOrderDiscount] = useState('');
  const [phone, setPhone] = useState('');
  const [paying, setPaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<{ sale: OrderDetail; pending: boolean } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const cats = useQuery({ queryKey: ['categories'], queryFn: () => api<{ data: Category[] }>('/admin/categories') });
  const refreshCatalogue = useCallback(() => fetchCatalogue().then(setBooks).catch(() => {}), []);
  useEffect(() => { void refreshCatalogue(); const t = setInterval(refreshCatalogue, 5 * 60_000); return () => clearInterval(t); }, [refreshCatalogue]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => (shelf === 'all' || b.category_id === shelf) && (!q || b.title_ar.toLowerCase().includes(q) || (b.title_en ?? '').toLowerCase().includes(q) || (b.author_name ?? '').toLowerCase().includes(q) || (b.isbn ?? '').replace(/-/g, '').includes(q.replace(/-/g, ''))));
  }, [books, shelf, search]);

  const inCart = (id: number) => cart.find((l) => l.book.id === id)?.quantity ?? 0;

  function add(book: Book) {
    if (book.stock - inCart(book.id) <= 0) toast(t('"{0}" غير متوفر في المخزون حسب النظام', book.title_ar), 'error');
    setCart((c) => {
      const i = c.findIndex((l) => l.book.id === book.id);
      if (i >= 0) return c.map((l, j) => (j === i ? { ...l, quantity: l.quantity + 1 } : l));
      return [...c, { book, quantity: 1, discountFils: 0 }];
    });
  }
  const setQty = (id: number, q: number) => setCart((c) => (q <= 0 ? c.filter((l) => l.book.id !== id) : c.map((l) => (l.book.id === id ? { ...l, quantity: q } : l))));
  const setLineDiscount = (id: number, fils: number) => setCart((c) => c.map((l) => (l.book.id === id ? { ...l, discountFils: fils } : l)));

  /** Barcode scanners type the ISBN and press Enter. */
  function onSearchEnter() {
    const code = search.trim().replace(/-/g, '');
    if (!code) return;
    const exact = books.find((b) => b.isbn && b.isbn.replace(/-/g, '') === code);
    if (exact) { add(exact); setSearch(''); return; }
    if (/^\d{10,13}$/.test(code)) { toast(t('الباركود غير موجود في الكتالوج'), 'error'); setSearch(''); return; }
    if (visible.length === 1) { add(visible[0]); setSearch(''); }
  }

  const subtotal = cart.reduce((s, l) => s + unitFils(l.book) * l.quantity - l.discountFils, 0);
  const discountFils = Math.min(toFils(orderDiscount), subtotal);
  const total = subtotal - discountFils;
  const count = cart.reduce((s, l) => s + l.quantity, 0);

  function reset() {
    setCart([]); setOrderDiscount(''); setPhone(''); setPaying(false);
    setTimeout(() => searchRef.current?.focus(), 50);
  }

  /** Optimistically lower local stock so the grid stays right while offline. */
  function takeLocalStock(lines: CartLine[]) {
    const next = books.map((b) => { const l = lines.find((x) => x.book.id === b.id); return l ? { ...b, stock: b.stock - l.quantity } : b; });
    setBooks(next);
    saveCatalogue(next);
  }

  async function pay(payments: SalePayload['payments']) {
    const payload: SalePayload = {
      client_id: newClientId(),
      items: cart.map((l) => ({ book_id: l.book.id, quantity: l.quantity, unit_price: fromFils(unitFils(l.book)), line_discount: fromFils(l.discountFils) })),
      discount: fromFils(discountFils),
      customer: phone.trim() ? { phone: phone.trim() } : null,
      payments,
    };
    setBusy(true);
    try {
      const sale = await api<OrderDetail>('/admin/pos/sales', { body: payload });
      takeLocalStock(cart);
      setReceipt({ sale, pending: false });
      reset();
      qc.invalidateQueries({ queryKey: ['pos'] });
    } catch (e) {
      if (isNetworkError(e)) {
        enqueue(payload);
        onOffline();
        takeLocalStock(cart);
        setReceipt({ sale: localSale(payload, cart), pending: true });
        reset();
      } else {
        toast((e as ApiError).message, 'error');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pos-body">
      <section className="pos-catalogue" aria-label={t('الكتب')}>
        <div className="row">
          <Input ref={searchRef} className="pos-search" placeholder={t('ابحث بالعنوان أو المؤلف، أو امسح الباركود')} value={search} autoFocus
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSearchEnter()} aria-label={t('بحث أو باركود')} />
          <Button variant="outline" size="lg" onClick={() => setHistoryOpen(true)}>{t('مبيعات الجلسة')}</Button>
        </div>
        <div className="shelf-tabs">
          <button className={`shelf-tab ${shelf === 'all' ? 'active' : ''}`} onClick={() => setShelf('all')}>{t('كل الكتب')}</button>
          {cats.data?.data.map((c) => (
            <button key={c.id} className={`shelf-tab ${shelf === c.id ? 'active' : ''}`} onClick={() => setShelf(c.id)}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: `var(--shelf-${c.shelf_color})`, marginInlineEnd: 6 }} />{c.name_ar}
            </button>
          ))}
        </div>
        <div className="book-grid">
          {visible.map((b) => {
            const left = b.stock - inCart(b.id);
            return (
              <button key={b.id} className={`book-tile ${left <= 0 ? 'out' : ''}`} onClick={() => add(b)}>
                <BookCover src={b.cover_url} title={b.title_ar} color={b.shelf_color} />
                <span className="t">{b.title_ar}</span>
                <span className="small muted">{b.author_name ?? ''}</span>
                <span className="row" style={{ marginTop: 'auto' }}>
                  <strong className="num">{fmt(fromFils(unitFils(b)), false)}</strong>
                  <span className="spacer" />
                  {left <= 0 ? <Pill tone="red">{t('نفد')}</Pill> : <span className="small muted num">{left}</span>}
                </span>
              </button>
            );
          })}
          {books.length > 0 && visible.length === 0 && <Empty title={t('لا توجد نتائج')} />}
          {books.length === 0 && <Empty title={t('جارٍ تحميل الكتب…')} />}
        </div>
      </section>

      <aside className="pos-cart" aria-label={t('السلة')}>
        <div className="row" style={{ padding: 'var(--s-md)' }}>
          <h3>{t('السلة')}</h3>
          {count > 0 && <span className="muted small">(<span className="num">{count}</span>)</span>}
          <span className="spacer" />
          {cart.length > 0 && <Button variant="ghost" size="sm" onClick={reset}>{t('تفريغ')}</Button>}
        </div>
        <div className="pos-cart-items">
          {cart.length === 0 && <Empty title={t('السلة فارغة')}>{t('اضغط على كتاب أو امسح الباركود')}</Empty>}
          {cart.map((l) => (
            <CartRow key={l.book.id} line={l} onQty={(q) => setQty(l.book.id, q)} onDiscount={(f) => setLineDiscount(l.book.id, f)} />
          ))}
        </div>
        <div className="pos-cart-footer">
          {cart.length > 0 && (
            <div className="grid-2" style={{ gap: 8 }}>
              <Input ltr inputMode="tel" placeholder={t('هاتف العميل (اختياري)')} value={phone} onChange={(e) => setPhone(e.target.value)} aria-label={t('هاتف العميل')} />
              <Input ltr inputMode="decimal" placeholder={t('خصم على الفاتورة')} value={orderDiscount} onChange={(e) => setOrderDiscount(e.target.value)} aria-label={t('خصم على الفاتورة')} />
            </div>
          )}
          <div className="totals">
            <div className="line"><span>{t('المجموع')}</span><span className="num">{fmt(fromFils(subtotal))}</span></div>
            {discountFils > 0 && <div className="line"><span>{t('خصم')}</span><span className="num">− {fmt(fromFils(discountFils))}</span></div>}
          </div>
          <Button className="pay-btn" disabled={cart.length === 0 || total < 0} onClick={() => setPaying(true)}>
            {t('الدفع ·')} <span className="num">{fmt(fromFils(total))}</span>
          </Button>
        </div>
      </aside>

      {paying && <PaymentModal currency={pos.currency} totalFils={total} busy={busy} onClose={() => setPaying(false)} onPay={pay} />}
      {receipt && (
        <Modal title={receipt.pending ? t('تم البيع (بانتظار المزامنة)') : t('تم البيع · {0}', receipt.sale.number)} onClose={() => setReceipt(null)} footer={<>
          <Button size="lg" onClick={printReceipt}>{t('طباعة الإيصال')}</Button>
          <Button size="lg" variant="outline" onClick={() => { setReceipt(null); searchRef.current?.focus(); }} style={{ flex: 1 }}>{t('بيع جديد')}</Button>
        </>}>
          {receipt.sale.change_due && Number(receipt.sale.change_due) > 0 && <div className="change-box">{t('الباقي للعميل')} <strong className="num">{fmt(receipt.sale.change_due)}</strong></div>}
          {receipt.pending && <div className="banner amber">{t('لا يوجد اتصال. حُفظت العملية على هذا الجهاز وستُرسل تلقائياً.')}</div>}
          <div style={{ background: 'var(--paper-100)', padding: 12, borderRadius: 8, maxHeight: 360, overflow: 'auto' }}>
            <Receipt sale={receipt.sale} pending={receipt.pending} location={session.location} cashier={user?.name} returnDays={settings?.pos_return_days} />
          </div>
        </Modal>
      )}
      {historyOpen && <SalesHistory session={session} settings={settings} onClose={() => setHistoryOpen(false)} />}
    </div>
  );
}

function CartRow({ line, onQty, onDiscount }: { line: CartLine; onQty: (q: number) => void; onDiscount: (fils: number) => void }) {
  const [showDiscount, setShowDiscount] = useState(line.discountFils > 0);
  const gross = unitFils(line.book) * line.quantity;
  return (
    <div className="cart-line">
      <div>
        <div style={{ fontWeight: 500 }}>{line.book.title_ar}</div>
        <div className="small muted num">{fmt(fromFils(unitFils(line.book)))}</div>
      </div>
      <div className="num" style={{ textAlign: 'end' }}>
        {fmt(fromFils(gross - line.discountFils), false)}
        {line.discountFils > 0 && <div className="small muted" style={{ textDecoration: 'line-through' }}>{fmt(fromFils(gross), false)}</div>}
      </div>
      <div className="row">
        <div className="stepper">
          <button onClick={() => onQty(line.quantity + 1)} aria-label={t('زيادة')}>+</button>
          <span className="num">{line.quantity}</span>
          <button onClick={() => onQty(line.quantity - 1)} aria-label={t('إنقاص')}>−</button>
        </div>
        {!showDiscount && <Button variant="ghost" size="sm" onClick={() => setShowDiscount(true)}>{t('خصم')}</Button>}
      </div>
      <Button variant="ghost" size="sm" style={{ color: 'var(--red)' }} onClick={() => onQty(0)}>{t('حذف')}</Button>
      {showDiscount && (
        <Input ltr inputMode="decimal" placeholder={t('خصم على السطر ({0})', currencyUnit(pos.currency))} defaultValue={line.discountFils ? fromFils(line.discountFils) : ''}
          onChange={(e) => onDiscount(Math.min(toFils(e.target.value), gross))} style={{ gridColumn: '1 / -1' }} aria-label={t('خصم على السطر')} />
      )}
    </div>
  );
}

/** A receipt-shaped object for a sale stored offline. */
function localSale(p: SalePayload, cart: CartLine[]): OrderDetail {
  const items = cart.map((l, i) => ({ id: i + 1, book_id: l.book.id, title: l.book.title_ar, unit_price: fromFils(unitFils(l.book)), quantity: l.quantity, line_discount: fromFils(l.discountFils), line_total: fromFils(unitFils(l.book) * l.quantity - l.discountFils), returned_quantity: 0 }));
  const subtotal = items.reduce((s, i) => s + toFils(i.line_total), 0);
  const cash = p.payments.find((x) => x.method === 'cash');
  return {
    id: 0, number: '', invoice_number: null, channel: 'pos', status: 'paid', payment_status: 'paid', payment_method: p.payments.length > 1 ? 'split' : p.payments[0].method,
    currency: pos.currency, total: fromFils(subtotal - toFils(p.discount)), subtotal: fromFils(subtotal), discount: p.discount ?? '0', delivery_fee: '0', refunded_total: '0',
    customer_name: null, customer_phone: p.customer?.phone ?? null, customer_email: null, customer_id: null, shipping_address: null, coupon_code: null, notes: null,
    pos_session_id: null, stock_conflict: 0, created_at: new Date().toISOString(), items,
    payments: p.payments.map((x, i) => ({ id: i + 1, provider: x.method === 'cash' ? 'cash' : 'card_terminal', method: x.method, amount: x.amount, cash_given: x.cash_given ?? null, status: 'captured', track_id: null, payment_id: null, reference: x.reference ?? null, created_at: new Date().toISOString() })),
    refunds: [], events: [],
    change_due: cash?.cash_given ? fromFils(toFils(cash.cash_given) - toFils(cash.amount)) : '0',
  };
}

/* ---------- Session sales, receipts and returns ---------- */

function SalesHistory({ session, settings, onClose }: { session: PosSession; settings?: Settings; onClose: () => void }) {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const list = useQuery({ queryKey: ['pos', 'sales', session.id, search], queryFn: () => api<Page<OrderRow & { refunded_total: string }>>('/admin/pos/sales', { query: { session_id: session.id, search, pageSize: 50 } }) });
  const lookup = useMutation({ mutationFn: (n: string) => api<OrderDetail>(`/admin/pos/sales/lookup/${encodeURIComponent(n)}`), onSuccess: (o) => setOpen(o.id) });

  return (
    <Modal title={t('مبيعات الجلسة')} onClose={onClose} wide>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (/^(P|INV)-\d+$/i.test(search.trim())) lookup.mutate(search.trim()); }}>
        <Input placeholder={t('رقم الفاتورة (للبحث في جلسات سابقة اكتب الرقم كاملاً، مثل INV-10025)')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button type="submit" variant="outline" disabled={!search.trim()}>{t('بحث')}</Button>
      </form>
      {lookup.error && <div className="banner red">{t('لم يُعثر على الفاتورة')}</div>}
      <table className="table">
        <thead><tr><th>{t('الوقت')}</th><th>{t('الفاتورة')}</th><th>{t('الكتب')}</th><th>{t('الدفع')}</th><th>{t('الإجمالي')}</th><th>{t('الحالة')}</th></tr></thead>
        <tbody>
          {list.data?.data.map((o) => (
            <tr key={o.id} className="clickable" onClick={() => setOpen(o.id)}>
              <td className="num">{timeOnly(o.created_at)}</td>
              <td className="num">{o.number}</td>
              <td className="num">{o.item_count}</td>
              <td>{o.payment_method === 'cash' ? t('نقداً') : o.payment_method === 'card' ? t('بطاقة') : t('مختلط')}</td>
              <td className="num">{fmt(o.total)}</td>
              <td>{o.status === 'paid' ? (Number(o.refunded_total) > 0 ? <Pill tone="amber">{t('مرتجع جزئي')}</Pill> : <Pill tone="green">{t('مدفوع')}</Pill>) : <Pill tone={orderStatus[o.status].tone}>{orderStatus[o.status].label}</Pill>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.data?.total === 0 && <Empty title={t('لا مبيعات في هذه الجلسة بعد')} />}
      {open && <SaleDetail id={open} session={session} returnDays={settings?.pos_return_days} isAdmin={user?.role === 'admin'} onClose={() => setOpen(null)} />}
    </Modal>
  );
}

function SaleDetail({ id, session, returnDays, isAdmin, onClose }: { id: number; session: PosSession; returnDays?: number; isAdmin: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const { data: sale } = useQuery({ queryKey: ['pos', 'sale', id], queryFn: () => api<OrderDetail>(`/admin/pos/sales/${id}`) });
  const [mode, setMode] = useState<'view' | 'return' | 'void'>('view');
  const [qty, setQty] = useState<Record<number, number>>({});
  const [method, setMethod] = useState<'cash' | 'card_terminal'>('cash');
  const [reason, setReason] = useState('');
  const done = (o: OrderDetail, msg: string) => { qc.setQueryData(['pos', 'sale', id], o); qc.invalidateQueries({ queryKey: ['pos'] }); setMode('view'); toast(msg); };
  const ret = useMutation({
    mutationFn: () => api<OrderDetail>(`/admin/pos/sales/${id}/return`, { body: { items: Object.entries(qty).filter(([, q]) => q > 0).map(([k, q]) => ({ order_item_id: Number(k), quantity: q })), method, reason: reason || null } }),
    onSuccess: (o) => done(o, t('تم الاسترجاع وأُعيدت الكتب للمخزون')),
  });
  const voidSale = useMutation({ mutationFn: () => api<OrderDetail>(`/admin/pos/sales/${id}/void`, { body: { reason } }), onSuccess: (o) => done(o, t('أُلغيت عملية البيع')) });

  if (!sale) return null;
  const canAct = sale.status !== 'cancelled' && sale.status !== 'refunded';
  const returnCount = Object.values(qty).reduce((s, q) => s + q, 0);

  return (
    <Modal title={t('فاتورة {0}', sale.invoice_number ?? sale.number)} onClose={onClose} wide footer={mode === 'view' ? <>
      <Button onClick={printReceipt}>{t('طباعة')}</Button>
      {canAct && <Button variant="outline" onClick={() => setMode('return')}>{t('استرجاع كتب')}</Button>}
      {canAct && isAdmin && sale.pos_session_id === session.id && Number(sale.refunded_total) === 0 && <Button variant="ghost" style={{ color: 'var(--red)' }} onClick={() => setMode('void')}>{t('إلغاء البيع')}</Button>}
    </> : mode === 'return' ? <>
      <Button variant="danger" loading={ret.isPending} disabled={!returnCount} onClick={() => ret.mutate()}>{t('استرجاع')} <span className="num">{returnCount}</span> {t('كتاب')}</Button>
      <Button variant="outline" onClick={() => setMode('view')}>{t('رجوع')}</Button>
    </> : <>
      <Button variant="danger" loading={voidSale.isPending} disabled={reason.trim().length < 2} onClick={() => voidSale.mutate()}>{t('تأكيد الإلغاء')}</Button>
      <Button variant="outline" onClick={() => setMode('view')}>{t('رجوع')}</Button>
    </>}>
      {(ret.error || voidSale.error) && <div className="banner red">{((ret.error ?? voidSale.error) as ApiError).message}</div>}
      {mode === 'view' && <div style={{ background: 'var(--paper-100)', padding: 12, borderRadius: 8 }}><Receipt sale={sale} location={session.location} cashier={user?.name} returnDays={returnDays} /></div>}
      {mode === 'return' && (
        <>
          <table className="table">
            <thead><tr><th>{t('الكتاب')}</th><th>{t('المباع')}</th><th>{t('المرتجع سابقاً')}</th><th>{t('استرجاع')}</th></tr></thead>
            <tbody>
              {sale.items.map((i) => {
                const max = i.quantity - i.returned_quantity;
                return (
                  <tr key={i.id}>
                    <td>{i.title}</td><td className="num">{i.quantity}</td><td className="num">{i.returned_quantity}</td>
                    <td>
                      <div className="stepper">
                        <button onClick={() => setQty({ ...qty, [i.id]: Math.min(max, (qty[i.id] ?? 0) + 1) })} disabled={(qty[i.id] ?? 0) >= max}>+</button>
                        <span className="num">{qty[i.id] ?? 0}</span>
                        <button onClick={() => setQty({ ...qty, [i.id]: Math.max(0, (qty[i.id] ?? 0) - 1) })}>−</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="grid-2">
            <Field label={t('طريقة إرجاع المبلغ')}>
              <div className="row">
                <label className="checkbox"><input type="radio" checked={method === 'cash'} onChange={() => setMethod('cash')} /> {t('نقداً')}</label>
                <label className="checkbox"><input type="radio" checked={method === 'card_terminal'} onChange={() => setMethod('card_terminal')} /> {t('على البطاقة (جهاز كي نت)')}</label>
              </div>
            </Field>
            <Field label={t('السبب')}><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          </div>
          <div className="small muted">{t('يُحسب المبلغ المسترجع بعد الخصومات تلقائياً.')}</div>
        </>
      )}
      {mode === 'void' && (
        <>
          <p style={{ margin: 0 }}>{t('سيُلغى البيع بالكامل، وتعود الكتب للمخزون، ويُخصم المبلغ من نقد الجلسة.')}</p>
          <Field label={t('سبب الإلغاء')}><Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
        </>
      )}
    </Modal>
  );
}

/* ---------- Close session ---------- */

function CloseSession({ session, queueCount, onCancel, onClosed }: { session: PosSession; queueCount: number; onCancel: () => void; onClosed: () => void }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [counted, setCounted] = useState('');
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState<PosSession | null>(null);
  const current = useQuery({ queryKey: ['pos', 'session'], queryFn: () => api<{ session: PosSession | null }>('/admin/pos/session/current') });
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/admin/settings') });
  const s = current.data?.session ?? session;
  const diff = toFils(counted) - toFils(s.expected_cash);
  const threshold = toFils(settings.data?.pos_cash_difference_threshold ?? '1');
  const m = useMutation({
    mutationFn: () => api<PosSession>(`/admin/pos/sessions/${session.id}/close`, { body: { counted_cash: counted, notes: notes || null } }),
    onSuccess: (r) => setResult(r),
  });

  if (result) {
    return (
      <div className="pos-center">
        <div className="card card-pad pos-panel stack">
          <h1>{t('أُغلقت الجلسة')}</h1>
          <div className="print-area receipt" style={{ width: '100%' }}>
            <h2>{t('ملخص الجلسة')}</h2>
            <div className="c">{result.location} · {user?.name}</div>
            <hr />
            <SummaryTable s={result} />
            {result.notes && <><hr /><div>{result.notes}</div></>}
          </div>
          <div className="row">
            <Button onClick={printReceipt}>{t('طباعة الملخص')}</Button>
            <Button variant="outline" onClick={() => { qc.invalidateQueries({ queryKey: ['pos'] }); onClosed(); }}>{t('فتح جلسة جديدة')}</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pos-center">
      <form className="card card-pad pos-panel stack" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <h1>{t('إغلاق الجلسة')}</h1>
        {queueCount > 0 && <div className="banner red">{t('توجد')} <span className="num">{queueCount}</span> {t('عملية بيع لم تُزامن بعد. انتظر عودة الاتصال قبل الإغلاق حتى يكون النقد المتوقع صحيحاً.')}</div>}
        <SummaryTable s={s} />
        <Field label={t('النقد الموجود فعلياً في الصندوق ({0})', currencyUnit(pos.currency))}>
          <Input ltr className="pos-search" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} autoFocus placeholder={zeroFor(pos.currency)} />
        </Field>
        {counted && (
          <div className={`banner ${diff === 0 ? 'green' : Math.abs(diff) > threshold ? 'red' : 'amber'}`}>
            {diff === 0 ? t('الصندوق مطابق تماماً.') : <>{t('الفرق')} <strong className="num">{fmt(fromFils(diff))}</strong> {diff < 0 ? t('(عجز)') : t('(زيادة)')}{Math.abs(diff) > threshold && t(' · أكبر من الحد المسموح، اكتب سبباً في الملاحظات')}</>}
          </div>
        )}
        <Field label={t('ملاحظات')}><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
        <div className="row">
          <Button type="submit" size="lg" loading={m.isPending} disabled={!counted || (Math.abs(diff) > threshold && !notes.trim())}>{t('إغلاق الجلسة')}</Button>
          <Button type="button" size="lg" variant="outline" onClick={onCancel}>{t('متابعة البيع')}</Button>
        </div>
      </form>
    </div>
  );
}

function SummaryTable({ s }: { s: PosSession }) {
  const fmt = (v: string | null | undefined) => money(v, s.currency);
  const rows: [string, string | number | null | undefined, boolean?][] = [
    [t('عدد المبيعات'), s.sale_count],
    [t('إجمالي المبيعات'), s.sales_total && fmt(s.sales_total)],
    [t('النقد الافتتاحي'), fmt(s.opening_float)],
    [t('مبيعات نقدية'), s.cash_sales && fmt(s.cash_sales)],
    [t('مرتجعات نقدية'), s.cash_refunds && Number(s.cash_refunds) ? `− ${fmt(s.cash_refunds)}` : null],
    [t('النقد المتوقع'), s.expected_cash && fmt(s.expected_cash), true],
    [t('النقد الفعلي'), s.counted_cash && fmt(s.counted_cash), true],
    [t('الفرق'), s.difference && fmt(s.difference), true],
    [t('مبيعات البطاقة (كي نت)'), s.card_sales && fmt(s.card_sales)],
  ];
  return (
    <table className="table">
      <tbody>
        {rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v, strong]) => (
          <tr key={k}><td>{k}</td><td className="num" style={{ textAlign: 'end', fontWeight: strong ? 600 : undefined }}>{v}</td></tr>
        ))}
      </tbody>
    </table>
  );
}
