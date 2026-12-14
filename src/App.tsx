import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Role } from './api/types';
import { useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { Card } from './components/ui';
import { AuthorsPage } from './pages/Authors';
import { BookFormPage } from './pages/BookForm';
import { BooksPage } from './pages/Books';
import { BannersPage } from './pages/Banners';
import { CategoriesPage } from './pages/Categories';
import { CouponsPage } from './pages/Coupons';
import { CustomerDetailPage, CustomersPage } from './pages/Customers';
import { DashboardPage } from './pages/Dashboard';
import { ForgotPasswordPage, LoginPage, ResetPasswordPage } from './pages/Login';
import { OrderDetailPage } from './pages/OrderDetail';
import { OrdersPage } from './pages/Orders';
import { PaymentsPage } from './pages/Payments';
import { PosSessionsPage } from './pages/PosSessions';
import { MessagesPage } from './pages/Messages';
import { ReviewsPage } from './pages/Reviews';
import { SettingsPage } from './pages/Settings';
import { ProfilePage, UsersPage } from './pages/Users';
import { PosApp } from './pos/PosApp';
import { t } from './i18n';

/** Requires login; `roles` limits who may open the page (admins always can). */
function Guard({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, loading, can } = useAuth();
  const location = useLocation();
  if (loading) return <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}><span className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !can(...roles)) return user.role === 'sales' ? <Navigate to="/pos" replace /> : <Card pad>{t('ليست لديك صلاحية لهذه الصفحة.')}</Card>;
  return <>{children}</>;
}

const staff: Role[] = ['editor'];
const adminOnly: Role[] = [];

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/pos" element={<Guard roles={['sales']}><PosApp /></Guard>} />
      <Route element={<Guard roles={staff}><Layout /></Guard>}>
        <Route index element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="coupons" element={<CouponsPage />} />
        <Route path="books" element={<BooksPage />} />
        <Route path="books/new" element={<BookFormPage />} />
        <Route path="books/:id" element={<BookFormPage />} />
        <Route path="authors" element={<AuthorsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="banners" element={<BannersPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="pos-sessions" element={<Guard roles={adminOnly}><PosSessionsPage /></Guard>} />
        <Route path="settings" element={<Guard roles={adminOnly}><SettingsPage /></Guard>} />
        <Route path="users" element={<Guard roles={adminOnly}><UsersPage /></Guard>} />
        <Route path="*" element={<Card pad>{t('الصفحة غير موجودة.')}</Card>} />
      </Route>
    </Routes>
  );
}
