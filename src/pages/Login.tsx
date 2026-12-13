import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, Field, Input, LangToggle } from '../components/ui';
import { t } from '../i18n';

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-art">
        <img className="auth-logo" src="/logo-wajd.png" width="82" height="113" alt={t('دار وجد')} />
        <div className="auth-copy">
          <span className="eyebrow">{t('لوحة التحكم')}</span>
          <div className="big">{t('دار وجد للنشر والتوزيع')}</div>
          <p>{t('إدارة الكتب والطلبات والمعارض من مكان واحد.')}</p>
        </div>
      </div>
      <div className="auth-form">{children}</div>
    </div>
  );
}

export function LoginPage() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={user.role === 'sales' ? '/pos' : '/'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(email.trim(), password);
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
        <div className="row" style={{ justifyContent: 'space-between' }}><h1>{t('تسجيل الدخول')}</h1><LangToggle /></div>
        <p className="muted" style={{ margin: 0 }}>{t('لوحة تحكم دار وجد ونقطة البيع في المعارض')}</p>
        {error && <div className="banner red" role="alert">{error}</div>}
        <Field label={t('البريد الإلكتروني')} htmlFor="email">
          <Input id="email" type="email" ltr autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label={t('كلمة المرور')} htmlFor="password">
          <Input id="password" type="password" ltr autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Link to="/forgot-password" className="small">{t('نسيت كلمة المرور؟')}</Link>
        <Button type="submit" size="lg" loading={loading} disabled={!email || !password}>{t('دخول')}</Button>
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
