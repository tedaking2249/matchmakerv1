import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import ProtectedRoute from './ProtectedRoute';
import AdminRoute     from './AdminRoute';

import LandingPage      from '../pages/auth/LandingPage';
import LoginPage        from '../pages/auth/LoginPage';
import RegisterPage     from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import ResetPasswordPage  from '../pages/auth/ResetPasswordPage';
import LikesPage from '../pages/user/LikesPage';
import HomePage         from '../pages/user/HomePage';
import DiscoverPage     from '../pages/user/DiscoverPage';
import MatchesPage      from '../pages/user/MatchesPage';
import ChatList         from '../pages/user/ChatList';
import ChatPage         from '../pages/user/ChatPage';
import NotificationsPage from '../pages/user/NotificationsPage';
import ProfilePage      from '../pages/user/ProfilePage';
import ProfileEdit      from '../pages/user/ProfileEdit';
import InterestPicker   from '../pages/user/InterestPicker';
import AdminDashboard   from '../pages/admin/AdminDashboard';
import UserManagement   from '../pages/admin/UserManagement';
import ReportManagement from '../pages/admin/ReportManagement';

// "/" — send logged-in users to their correct home, guests see landing
import RoomsPage from '../pages/user/RoomsPage';

import NewsPage from '../pages/user/NewsPage';

const RootRedirect = () => {
  const { user } = useAuth();
  if (!user) return <LandingPage />;
  return <Navigate to={user.role === 'Admin' ? '/admin' : '/home'} replace />;
};

// "/login" — already logged-in users should not see login page
const LoginGuard = () => {
  const { user } = useAuth();
  if (!user) return <LoginPage />;
  return <Navigate to={user.role === 'Admin' ? '/admin' : '/home'} replace />;
};

const AppRouter = () => (
  <Router>
    <Routes>
      {/* Public */}
      <Route path="/"         element={<RootRedirect />} />
      <Route path="/login"    element={<LoginGuard />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password"  element={<ResetPasswordPage />} />

      {/* User-only — Admin is bounced to /admin */}
      <Route path="/home"           element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
      <Route path="/discover"       element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} />
      <Route path="/matches"        element={<ProtectedRoute><MatchesPage /></ProtectedRoute>} />
      <Route path="/chat-list"      element={<ProtectedRoute><ChatList /></ProtectedRoute>} />
      <Route path="/chat/:receiverId" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
      <Route path="/notifications"  element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
      <Route path="/profile"        element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
      <Route path="/profile/edit"   element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
      <Route path="/interests"      element={<ProtectedRoute><InterestPicker /></ProtectedRoute>} />
      <Route path="/settings"       element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

      {/* Admin-only — regular Users are bounced to /home */}
      <Route path="/admin"          element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/users"    element={<AdminRoute><UserManagement /></AdminRoute>} />
      <Route path="/admin/reports"  element={<AdminRoute><ReportManagement /></AdminRoute>} />

      <Route path="/rooms"       element={<ProtectedRoute><RoomsPage /></ProtectedRoute>} />
      <Route path="/admin/rooms" element={<AdminRoute><RoomsPage /></AdminRoute>} />

      <Route path="/news"       element={<ProtectedRoute><NewsPage /></ProtectedRoute>} />
      <Route path="/admin/news" element={<AdminRoute><NewsPage /></AdminRoute>} />

      {/* Catch-all */}
      <Route path="/likes" element={<ProtectedRoute><LikesPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Router>
);

export default AppRouter;
