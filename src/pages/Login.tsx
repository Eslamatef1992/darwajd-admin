import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Button, Field, Input } from '../components/ui';

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-art">
        <img src="/favicon.svg" width="64" height="64" alt="" />
        <div className="big">دار وجد</div>
        <p>إدارة الكتب والطلبات والمعارض من مكان واحد.</p>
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
        <h1>تسجيل الدخول</h1>
        <p className="muted" style={{ margin: 0 }}>لوحة تحكم دار وجد ونقطة البيع في المعارض</p>
        {error && <div className="banner red" role="alert">{error}</div>}
        <Field label="البريد الإلكتروني" htmlFor="email">
          <Input id="email" type="email" ltr autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="كلمة المرور" htmlFor="password">
          <Input id="password" type="password" ltr autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <Link to="/forgot-password" className="small">نسيت كلمة المرور؟</Link>
        <Button type="submit" size="lg" loading={loading} disabled={!email || !password}>دخول</Button>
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
          <h1>تحقق من بريدك</h1>
          <p className="muted" style={{ margin: 0 }}>
            إذا كان <span className="num">{email}</span> مسجلاً لدينا، فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة. الرابط صالح لمدة ساعة.
          </p>
          <Link to="/login">العودة لتسجيل الدخول</Link>
        </form>
      ) : (
        <form onSubmit={submit}>
          <h1>نسيت كلمة المرور</h1>
          <p className="muted" style={{ margin: 0 }}>أدخل بريدك وسنرسل لك رابط إعادة التعيين.</p>
          {error && <div className="banner red">{error}</div>}
          <Field label="البريد الإلكتروني" htmlFor="email">
            <Input id="email" type="email" ltr value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Button type="submit" size="lg" loading={loading} disabled={!email}>إرسال الرابط</Button>
          <Link to="/login" className="small">العودة لتسجيل الدخول</Link>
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
          <h1>تم تغيير كلمة المرور</h1>
          <p className="muted" style={{ margin: 0 }}>يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.</p>
          <Link to="/login" className="btn btn-primary btn-lg">تسجيل الدخول</Link>
        </form>
      ) : !token ? (
        <form onSubmit={(e) => e.preventDefault()}>
          <h1>الرابط غير صالح</h1>
          <p className="muted">اطلب رابطاً جديداً لإعادة التعيين.</p>
          <Link to="/forgot-password">طلب رابط جديد</Link>
        </form>
      ) : (
        <form onSubmit={submit}>
          <h1>كلمة مرور جديدة</h1>
          {error && (
            <div className="banner red">
              {error} <Link to="/forgot-password">اطلب رابطاً جديداً</Link>
            </div>
          )}
          <Field label="كلمة المرور الجديدة" hint="٨ أحرف على الأقل" htmlFor="pw">
            <Input id="pw" type="password" ltr value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="تأكيد كلمة المرور" error={mismatch ? 'كلمتا المرور غير متطابقتين' : undefined} htmlFor="pw2">
            <Input id="pw2" type="password" ltr invalid={mismatch} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" loading={loading} disabled={password.length < 8 || password !== confirm}>حفظ</Button>
        </form>
      )}
    </AuthShell>
  );
}
