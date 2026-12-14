import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import type { Page } from '../api/client';
import { isEn, setLang, t } from '../i18n';

type BtnVariant = 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
export function Button({ variant = 'primary', size, loading, block, className = '', children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'lg'; loading?: boolean; block?: boolean }) {
  return (
    <button type="button" className={`btn btn-${variant} ${size ? `btn-${size}` : ''} ${block ? 'btn-block' : ''} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading && <span className="spinner" aria-hidden />}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, children, htmlFor }: { label?: string; hint?: ReactNode; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="error" role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Input({ invalid, ltr, className = '', ...rest }: React.ComponentProps<'input'> & { invalid?: boolean; ltr?: boolean }) {
  return <input className={`input ${invalid ? 'invalid' : ''} ${ltr ? 'input-ltr' : ''} ${className}`} aria-invalid={invalid || undefined} {...rest} />;
}
export function Select({ className = '', ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`select ${className}`} {...rest} />;
}
export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`textarea ${className}`} {...rest} />;
}

/** On/off toggle with its label. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  return (
    <label className={`switch ${checked ? 'on' : ''}`}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" aria-hidden="true"><i /></span>
      <span>{label}</span>
    </label>
  );
}

export function Pill({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'blue' | 'gray'; children: ReactNode }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function Card({ title, actions, children, pad, className = '' }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; pad?: boolean; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-header">
          <h3>{title}</h3>
          <span className="spacer" />
          {actions}
        </div>
      )}
      {pad ? <div className="card-pad">{children}</div> : children}
    </section>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      <span className="spacer" />
      {actions}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden><path d="M12 14h16a6 6 0 0 1 6 6v30a5 5 0 0 0-5-5H12zM52 14H38a6 6 0 0 0-6 6v30a5 5 0 0 1 5-5h15z" fill="none" stroke="#B5ADA1" strokeWidth="2.5" strokeLinejoin="round" /></svg>
      <div className="title">{title}</div>
      {children}
    </div>
  );
}

export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <tbody>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i}>
          {Array.from({ length: cols }).map((__, j) => (
            <td key={j}><div className="skeleton" style={{ height: 14, width: `${50 + ((i + j) % 4) * 12}%` }} /></td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function Pagination<T>({ page, onPage }: { page?: Page<T>; onPage: (p: number) => void }) {
  if (!page || page.total <= page.pageSize) return null;
  const pages = Math.ceil(page.total / page.pageSize);
  return (
    <div className="pagination">
      <span className="muted small">
        {(page.page - 1) * page.pageSize + 1}–{Math.min(page.page * page.pageSize, page.total)} {t('من')} {page.total}
      </span>
      <span className="spacer" />
      <Button variant="outline" size="sm" disabled={page.page <= 1} onClick={() => onPage(page.page - 1)}>{t('السابق')}</Button>
      <span className="small num">{page.page} / {pages}</span>
      <Button variant="outline" size="sm" disabled={page.page >= pages} onClick={() => onPage(page.page + 1)}>{t('التالي')}</Button>
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h3>{title}</h3>
          <span className="spacer" />
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={t('إغلاق')}>✕</Button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = t('تأكيد'), danger, loading, onConfirm, onClose, children }: { title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void; children?: ReactNode }) {
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      <Button variant="outline" onClick={onClose}>{t('تراجع')}</Button>
    </>}>
      <p style={{ margin: 0 }}>{message}</p>
      {children}
    </Modal>
  );
}

/* ---------- Toasts ---------- */
type Toast = { id: number; text: string; kind: 'info' | 'success' | 'error' };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function BookCover({ src, title, color }: { src?: string | null; title: string; color?: string | null }) {
  if (src) return <img className="cover" src={src} alt="" loading="lazy" />;
  return <div className="cover" style={{ background: `var(--shelf-${color ?? 'novels'})` }} aria-hidden>{title.slice(0, 1)}</div>;
}

/** Switches between Arabic and English (saves and reloads). */
export function LangToggle({ variant = 'ghost' }: { variant?: BtnVariant }) {
  return (
    <Button variant={variant} size="sm" lang={isEn ? 'ar' : 'en'} onClick={() => setLang(isEn ? 'ar' : 'en')}>
      {isEn ? 'العربية' : 'English'}
    </Button>
  );
}
