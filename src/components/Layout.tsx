import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { roleLabel } from '../lib/format';
import { Button, LangToggle } from './ui';
import { t } from '../i18n';

type Item = { to: string; label: string; admin?: boolean; badge?: number };

export function Layout() {
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const counts = useQuery({ queryKey: ['orders', 'counts'], queryFn: () => api<Record<string, number>>('/admin/orders/counts'), refetchInterval: 60_000 });
  const toShip = (counts.data?.paid ?? 0) + (counts.data?.processing ?? 0);
  const unread = useQuery({ queryKey: ['contact-messages', 'new-count'], queryFn: () => api<{ total: number }>('/admin/contact-messages', { query: { status: 'new', pageSize: 1 } }), refetchInterval: 60_000, enabled: can('editor') });

  const groups: { title: string; items: Item[] }[] = [
    { title: t('نظرة عامة'), items: [{ to: '/', label: t('لوحة المعلومات') }] },
    { title: t('المبيعات'), items: [
      { to: '/orders', label: t('الطلبات'), badge: toShip || undefined },
      { to: '/payments', label: t('المدفوعات') },
      { to: '/coupons', label: t('الكوبونات') },
      { to: '/pos-sessions', label: t('جلسات نقطة البيع'), admin: true },
    ] },
    { title: t('الكتب'), items: [
      { to: '/books', label: t('الكتب والمخزون') },
      { to: '/authors', label: t('المؤلفون') },
      { to: '/categories', label: t('الرفوف') },
      { to: '/banners', label: t('البنرات') },
    ] },
    { title: t('العملاء'), items: [{ to: '/customers', label: t('العملاء') }, { to: '/messages', label: t('رسائل تواصل معنا'), badge: unread.data?.total || undefined }, { to: '/reviews', label: t('آراء القرّاء') }] },
    { title: t('الإعدادات'), items: [
      { to: '/settings', label: t('إعدادات المتجر'), admin: true },
      { to: '/users', label: t('المستخدمون والصلاحيات'), admin: true },
    ] },
  ];

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div className="brand">
          <img className="brand-logo" src="/logo-wajd.png" width="34" height="47" alt="" />
          <div>
            <div className="brand-name">{t('دار وجد')}</div>
            <div className="small" style={{ color: 'var(--paper-400)' }}>{t('لوحة التحكم')}</div>
          </div>
        </div>
        {groups.map((g) => {
          const items = g.items.filter((i) => !i.admin || user?.role === 'admin');
          if (!items.length) return null;
          return (
            <nav key={g.title} aria-label={g.title}>
              <div className="nav-group">{g.title}</div>
              {items.map((i) => (
                <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  {i.label}
                  {i.badge ? <span className="count">{i.badge}</span> : null}
                </NavLink>
              ))}
            </nav>
          );
        })}
        {can('sales') && <NavLink to="/pos" className="nav-link nav-pos">{t('فتح نقطة البيع')}</NavLink>}
      </aside>
      <div className="main">
        <header className="topbar">
          <Button variant="outline" size="sm" className="menu-btn" onClick={() => setOpen(true)} aria-label={t('القائمة')}>☰</Button>
          <span className="spacer" />
          <NavLink to="/profile" className="row" style={{ color: 'inherit' }}>
            <span style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--cream-200)', display: 'grid', placeItems: 'center', fontWeight: 600 }}>{user?.name.slice(0, 1)}</span>
            <span>
              <div style={{ lineHeight: '18px' }}>{user?.name}</div>
              <div className="small muted">{user && roleLabel[user.role]}</div>
            </span>
          </NavLink>
          <LangToggle />
          <Button variant="ghost" size="sm" onClick={logout}>{t('خروج')}</Button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
