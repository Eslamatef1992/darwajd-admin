import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { AdminUser, Role } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Button, Card, Field, Input, Modal, PageHeader, Pill, Select, useToast } from '../components/ui';
import { dateTime, gccCodes, gccCountries, roleLabel, type GccCountry } from '../lib/format';
import { t } from '../i18n';

const roleHelp: Record<Role, string> = {
  admin: t('كل الصلاحيات، بما فيها الإعدادات والمستخدمين والاسترجاع'),
  editor: t('الطلبات والكتب والعملاء والكوبونات'),
  sales: t('نقطة البيع في المعارض فقط'),
};

export function UsersPage() {
  const [editing, setEditing] = useState<Partial<AdminUser> | null>(null);
  const { data } = useQuery({ queryKey: ['users'], queryFn: () => api<{ data: AdminUser[] }>('/admin/users') });
  return (
    <>
      <PageHeader title={t('المستخدمون والصلاحيات')} actions={<Button onClick={() => setEditing({ role: 'sales', is_active: true })}>{t('إضافة مستخدم')}</Button>} />
      <div className="grid-3">
        {(Object.keys(roleHelp) as Role[]).map((r) => (
          <Card key={r} pad><strong>{roleLabel[r]}</strong><div className="small muted">{roleHelp[r]}</div></Card>
        ))}
      </div>
      <Card>
        <table className="table">
          <thead><tr><th>{t('الاسم')}</th><th>{t('البريد')}</th><th>{t('الدور')}</th><th>{t('دولة البيع')}</th><th>{t('الحالة')}</th><th>{t('آخر دخول')}</th><th /></tr></thead>
          <tbody>
            {data?.data.map((u) => (
              <tr key={u.id}>
                <td style={{ fontWeight: 500 }}>{u.name}</td>
                <td className="num">{u.email}</td>
                <td>{roleLabel[u.role]}</td>
                <td className="small">{u.pos_country ? gccCountries[u.pos_country as GccCountry]?.name : '—'}</td>
                <td>{u.is_active ? <Pill tone="green">{t('نشط')}</Pill> : <Pill tone="gray">{t('موقوف')}</Pill>}</td>
                <td className="small">{dateTime(u.last_login_at)}</td>
                <td><Button variant="ghost" size="sm" onClick={() => setEditing(u)}>{t('تعديل')}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {editing && <UserModal user={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function UserModal({ user, onClose }: { user: Partial<AdminUser>; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState({ name: user.name ?? '', email: user.email ?? '', role: user.role ?? 'sales', is_active: Boolean(user.is_active ?? true), password: '', pos_country: user.pos_country ?? '' });
  const m = useMutation({
    mutationFn: () => user.id
      ? api(`/admin/users/${user.id}`, { method: 'PUT', body: { name: f.name, role: f.role, is_active: f.is_active, password: f.password, pos_country: f.pos_country || null } })
      : api('/admin/users', { body: { name: f.name, email: f.email, role: f.role, password: f.password, pos_country: f.pos_country || null } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); toast(t('تم الحفظ')); onClose(); },
  });
  const valid = f.name.trim() && (user.id || (f.email && f.password.length >= 8)) && (!f.password || f.password.length >= 8);
  return (
    <Modal title={user.id ? t('تعديل مستخدم') : t('مستخدم جديد')} onClose={onClose} footer={<>
      <Button loading={m.isPending} disabled={!valid} onClick={() => m.mutate()}>{t('حفظ')}</Button>
      <Button variant="outline" onClick={onClose}>{t('إلغاء')}</Button>
    </>}>
      {m.error && <div className="banner red">{(m.error as ApiError).message}</div>}
      <Field label={t('الاسم')}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label={t('البريد الإلكتروني')}><Input ltr type="email" value={f.email} disabled={!!user.id} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label={t('الدور')} hint={roleHelp[f.role]}>
        <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
          {(Object.keys(roleLabel) as Role[]).map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
        </Select>
      </Field>
      <Field label={t('دولة البيع في نقطة البيع')} hint={f.role === 'sales' ? t('يفتح الموظف جلسات البيع بهذه الدولة فقط، ويرى أسعارها وعملتها.') : t('الدولة المقترحة عند فتح جلسة بيع.')}>
        <Select value={f.pos_country} onChange={(e) => setF({ ...f, pos_country: e.target.value })}>
          <option value="">{f.role === 'sales' ? t('أي دولة (يختار عند فتح الجلسة)') : t('بدون')}</option>
          {gccCodes.map((c) => <option key={c} value={c}>{gccCountries[c].name} ({gccCountries[c].currency})</option>)}
        </Select>
      </Field>
      <Field label={user.id ? t('كلمة مرور جديدة (اختياري)') : t('كلمة المرور')} hint={t('٨ أحرف على الأقل')}><Input ltr type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      {user.id && <label className="checkbox"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> {t('الحساب نشط')}</label>}
    </Modal>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const m = useMutation({
    mutationFn: () => api('/auth/change-password', { body: { currentPassword: cur, newPassword: pw } }),
    onSuccess: () => { toast(t('تم تغيير كلمة المرور')); setCur(''); setPw(''); },
    onError: (e: ApiError) => toast(e.message, 'error'),
  });
  return (
    <>
      <PageHeader title={t('حسابي')} sub={`${user?.name} · ${user?.email}`} />
      <Card title={t('تغيير كلمة المرور')} pad className="" >
        <form className="stack" style={{ maxWidth: 380 }} onSubmit={(e: FormEvent) => { e.preventDefault(); m.mutate(); }}>
          <Field label={t('كلمة المرور الحالية')}><Input ltr type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label={t('كلمة المرور الجديدة')} hint={t('٨ أحرف على الأقل')}><Input ltr type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Button type="submit" loading={m.isPending} disabled={!cur || pw.length < 8}>{t('حفظ')}</Button>
        </form>
      </Card>
    </>
  );
}
