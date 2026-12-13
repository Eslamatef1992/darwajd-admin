import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { roleLabel } from '../lib/format';
import { Button } from './ui';

type Item = { to: string; label: string; admin?: boolean; badge?: number };

export function Layout() {
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const counts = useQuery({ queryKey: ['orders', 'counts'], queryFn: () => api<Record<string, number>>('/admin/orders/counts'), refetchInterval: 60_000 });
  const toShip = (counts.data?.paid ?? 0) + (counts.data?.processing ?? 0);

  const groups: { title: string; items: Item[] }[] = [
    { title: 'نظرة عامة', items: [{ to: '/', label: 'لوحة المعلومات' }] },
    { title: 'المبيعات', items: [
      { to: '/orders', label: 'الطلبات', badge: toShip || undefined },
      { to: '/payments', label: 'المدفوعات' },
      { to: '/coupons', label: 'الكوبونات' },
      { to: '/pos-sessions', label: 'جلسات نقطة البيع', admin: true },
    ] },
    { title: 'الكتب', items: [
      { to: '/books', label: 'الكتب والمخزون' },
      { to: '/authors', label: 'المؤلفون' },
      { to: '/categories', label: 'الرفوف' },
    ] },
    { title: 'العملاء', items: [{ to: '/customers', label: 'العملاء' }] },
    { title: 'الإعدادات', items: [
      { to: '/settings', label: 'إعدادات المتجر', admin: true },
      { to: '/users', label: 'المستخدمون والصلاحيات', admin: true },
    ] },
  ];

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div className="brand">
          <div className="brand-mark"><img src="/favicon.svg" width="36" height="36" alt="" /></div>
          <div>
            <div className="brand-name">دار وجد</div>
            <div className="small" style={{ color: 'var(--paper-400)' }}>لوحة التحكم</div>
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
        {can('sales') && <NavLink to="/pos" className="nav-link nav-pos">فتح نقطة البيع</NavLink>}
      </aside>
      <div className="main">
        <header className="topbar">
          <Button variant="outline" size="sm" className="menu-btn" onClick={() => setOpen(true)} aria-label="القائمة">☰</Button>
          <span className="spacer" />
          <NavLink to="/profile" className="row" style={{ color: 'inherit' }}>
            <span style={{ width: 32, height: 32, borderRadius: 16, background: 'var(--cream-200)', display: 'grid', placeItems: 'center', fontWeight: 600 }}>{user?.name.slice(0, 1)}</span>
            <span>
              <div style={{ lineHeight: '18px' }}>{user?.name}</div>
              <div className="small muted">{user && roleLabel[user.role]}</div>
            </span>
          </NavLink>
          <Button variant="ghost" size="sm" onClick={logout}>خروج</Button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
