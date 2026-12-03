import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import UserLayout from './components/layouts/user/userLayout';
import ProtectedRoute from './components/common/ProtectedRoute';

import NotFound from './pages/NotFound';
import Home from './pages/user/Home';
import Product from './pages/user/Product';
import ProductDetail from './pages/user/ProductDetail';

const AdminLayout = lazy(() => import('./components/layouts/admin/adminLayout'));
const Auth = lazy(() => import('./pages/Auth'));
const ProfilePage = lazy(() => import('./pages/user/Profile'));
const Cart = lazy(() => import('./pages/user/Cart'));
const Checkout = lazy(() => import('./pages/user/Checkout'));
const MyOrders = lazy(() => import('./pages/user/MyOrders'));
const ReviewOrder = lazy(() => import('./pages/user/ReviewOrder'));
const VNPAYReturn = lazy(() => import('./pages/user/VNPAYReturn'));
const PaymentResult = lazy(() => import('./pages/user/PaymentResult'));
const Collections = lazy(() => import('./pages/user/Collections'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const RolePage = lazy(() => import('./pages/admin/role/RolePage'));
const TrackOrder = lazy(() => import('./pages/user/TrackOrder'));
const Wishlist = lazy(() => import('./pages/user/Wishlist'));
const UserPage = lazy(() => import('./pages/admin/user/UserPage'));
const ProductPage = lazy(() => import('./pages/admin/product/ProductPage'));
const VariantPage = lazy(() => import('./pages/admin/product-variant/VariantPage'));
const OrderPage = lazy(() => import('./pages/admin/order/OrderPage'));
const ReviewPage = lazy(() => import('./pages/admin/review/ReviewPage'));
const AuditLogPage = lazy(() => import('./pages/admin/audit/AuditLogPage'));
const CouponPage = lazy(() => import('./pages/admin/coupon/CouponPage'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'));

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>}>
      <Routes>
        {/* ROUTES USER */}
        <Route path="/" element={<UserLayout />}>
          <Route index element={<Home />} />
          <Route path='products' element={<Product />} />
          <Route path="product/:slug" element={<ProductDetail />} />
          <Route path="/order/vnpay-return" element={<VNPAYReturn />} />
          <Route path="/payment-result" element={<PaymentResult />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/track" element={<TrackOrder />} />

          {/* Trang yêu cầu đăng nhập (Role nào cũng được) */}
          <Route path='profile' element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path='cart' element={<ProtectedRoute><Cart /></ProtectedRoute>} />
          <Route path='checkout' element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
          <Route path='my-orders' element={<ProtectedRoute><MyOrders /></ProtectedRoute>} />
          <Route path='orders/:id/review' element={<ProtectedRoute><ReviewOrder /></ProtectedRoute>} />
        </Route>

        {/* ROUTES ADMIN: Chỉ dành cho role 'admin' */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="roles" element={<RolePage />} />
          <Route path="users" element={<UserPage />} />
          <Route path="products" element={<ProductPage />} />
          <Route path="variants" element={<VariantPage />} />
          <Route path='orders' element={<OrderPage />} />
          <Route path="reviews" element={<ReviewPage />} />
          <Route path="coupons" element={<CouponPage />} />
          <Route path="audit" element={<AuditLogPage />} />
        </Route>

        {/* AUTH */}
        <Route path="/auth/login" element={<Auth />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;