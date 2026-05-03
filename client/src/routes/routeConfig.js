// Auth Pages
import LandingPage from '../pages/auth/LandingPage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';

// Student Pages
import DiscoveryPage from '../pages/DiscoveryPage';
import ChatPage from '../pages/ChatPage';
import ProfilePage from '../pages/ProfilePage';
import SettingsPage from '../pages/SettingsPage';
import NotificationsPage from '../pages/NotificationsPage';

// Admin Pages
import AdminDashboard from '../pages/Admin/AdminDashboard';
import UserManagement from '../pages/Admin/UserManagement';
import ReportManagement from '../pages/Admin/ReportManagement';

export const publicRoutes = [
  { path: '/', component: LandingPage },
  { path: '/login', component: LoginPage },
  { path: '/register', component: RegisterPage },
];

export const studentRoutes = [
  { path: '/discovery', component: DiscoveryPage },
  { path: '/chat', component: ChatPage },
  { path: '/profile', component: ProfilePage },
  { path: '/settings', component: SettingsPage },
  { path: '/notifications', component: NotificationsPage },
];

export const adminRoutes = [
  { path: '/admin', component: AdminDashboard },
  { path: '/admin/users', component: UserManagement },
  { path: '/admin/reports', component: ReportManagement },
];