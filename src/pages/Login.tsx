import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, Field, Input } from '../components/ui';
import { isEn, setLang, t } from '../i18n';

const mailIcon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
const lockIcon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>;
const eyeIcon = (open: boolean) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{!open && <path d="M4 4l16 16" />}
  </svg>
);
const arrowIcon = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="flip-ltr"><path d="M19 12H5m6-6-6 6 6 6" /></svg>;

/** Admin sign-in pages (07.1): faded bookshelf background, centred card, language pill, copyright. */
function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-lang"><button type="button" className="lang-pill" lang={isEn ? 'ar' : 'en'} onClick={() => setLang(isEn ? 'ar' : 'en')}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" /></svg> {isEn ? 'العربية' : 'English'}
      </button></div>
      <div className="auth-card">
        <img className="auth-logo" src="/logo-wajd.png" width="44" height="61" alt={t('دار وجد')} />
        {children}
        <a className="powered" href="https://teknulugy.com" target="_blank" rel="noopener" dir="ltr">powered by teknulugy</a>
      </div>
      <p className="auth-copy">© {new Date().getFullYear()} {t('دار وجد للنشر والتوزيع')}</p>
    </div>
  );
}

function IconInput({ icon, end, ...rest }: React.ComponentProps<'input'> & { icon: React.ReactNode; end?: React.ReactNode }) {
  return (
    <div className="icon-input">
      <span className="lead">{icon}</span>
      <input className="input" dir="ltr" {...rest} />
      {end}
    </div>
  );
}

export function LoginPage() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={user.role === 'sales' ? '/pos' : '/'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(email.trim(), password, remember);
      nav(u.role === 'sales' ? '/pos' : location.state?.from ?? '/', { replace: true });
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <form onSubmit={submit} noValidate>
        <div className="auth-head">
          <h1>{t('لوحة تحكم وجد')}</h1>
          <p>{t('سجّل دخولك لإدارة الطلبات والمخزون والمعارض.')}</p>
        </div>
        {error && <div className="banner red" role="alert">{error}</div>}
        <Field label={t('البريد الإلكتروني')} htmlFor="email">
          <IconInput icon={mailIcon} id="email" type="email" autoComplete="username" placeholder="name@wajd.com.kw" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label={t('كلمة المرور')} htmlFor="password">
          <IconInput icon={lockIcon} id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required
            end={<button type="button" className="eye" aria-label={show ? t('إخفاء كلمة المرور') : t('إظهار كلمة المرور')} aria-pressed={show} onClick={() => setShow(!show)}>{eyeIcon(!show)}</button>} />
        </Field>
        <div className="auth-row">
          <label className="checkbox"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> {t('تذكّرني')}</label>
          <Link to="/forgot-password" className="small">{t('نسيت كلمة المرور؟')}</Link>
        </div>
        <Button type="submit" size="lg" block loading={loading} disabled={!email || !password}>{t('تسجيل الدخول')} {arrowIcon}</Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/auth/forgot-password', { body: { email: email.trim() } });
      setSent(true);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {sent ? (
        <form onSubmit={(e) => e.preventDefault()}>
          <h1>{t('تحقق من بريدك')}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {t('إذا كان')} <span className="num">{email}</span> {t('مسجلاً لدينا، فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة. الرابط صالح لمدة ساعة.')}
          </p>
          <Link to="/login">{t('العودة لتسجيل الدخول')}</Link>
        </form>
      ) : (
        <form onSubmit={submit}>
          <h1>{t('نسيت كلمة المرور')}</h1>
          <p className="muted" style={{ margin: 0 }}>{t('أدخل بريدك وسنرسل لك رابط إعادة التعيين.')}</p>
          {error && <div className="banner red">{error}</div>}
          <Field label={t('البريد الإلكتروني')} htmlFor="email">
            <Input id="email" type="email" ltr value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button type="submit" size="lg" loading={loading} disabled={!email}>{t('إرسال الرابط')}</Button>
          <Link to="/login" className="small">{t('العودة لتسجيل الدخول')}</Link>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/auth/reset-password', { body: { token, password } });
      setDone(true);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      {done ? (
        <form onSubmit={(e) => e.preventDefault()}>
          <h1>{t('تم تغيير كلمة المرور')}</h1>
          <p className="muted" style={{ margin: 0 }}>{t('يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.')}</p>
          <Link to="/login" className="btn btn-primary btn-lg">{t('تسجيل الدخول')}</Link>
        </form>
      ) : !token ? (
        <form onSubmit={(e) => e.preventDefault()}>
          <h1>{t('الرابط غير صالح')}</h1>
          <p className="muted">{t('اطلب رابطاً جديداً لإعادة التعيين.')}</p>
          <Link to="/forgot-password">{t('طلب رابط جديد')}</Link>
        </form>
      ) : (
        <form onSubmit={submit}>
          <h1>{t('كلمة مرور جديدة')}</h1>
          {error && (
            <div className="banner red">
              {error} <Link to="/forgot-password">{t('اطلب رابطاً جديداً')}</Link>
            </div>
          )}
          <Field label={t('كلمة المرور الجديدة')} hint={t('٨ أحرف على الأقل')} htmlFor="pw">
            <Input id="pw" type="password" ltr value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label={t('تأكيد كلمة المرور')} error={mismatch ? t('كلمتا المرور غير متطابقتين') : undefined} htmlFor="pw2">
            <Input id="pw2" type="password" ltr invalid={mismatch} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" loading={loading} disabled={password.length < 8 || password !== confirm}>{t('حفظ')}</Button>
        </form>
      )}
    </AuthShell>
  );
}
