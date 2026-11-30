import React, { Suspense, useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AuthProvider from './AuthProvider';
import ThemeProvider from './ThemeProvider';
import I18nProvider from './I18nProvider';
import { useAuth } from './authContext';
import { useI18n, tk } from './i18n';
import Landing from './landing';
import { AuthCallback, ForgotPassword, ResetPassword, FullPageLoader, ProfileLoadError } from './authPages';
import { BRAND_NAME } from './brand';
import { pages } from './routes';
import RouteFallback from '@/components/PageSkeleton';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import AuthTransitionOverlay from '@/components/AuthTransitionOverlay';

// Every page except the landing page is loaded on demand (see routes.js). The heavy ones matter
// most: the scanner pulls in the AI model runtime, the map Leaflet, and the dashboard/console charts.
const { About, Dashboard, Scanner, Admin, Counter, Leagues, BinMap, BinDisplay, Profile, AuthPage } = pages;

const TITLES = {
  '/login': tk('Log in'),
  '/register': tk('Create account'),
  '/forgot-password': tk('Forgot password'),
  '/reset-password': tk('Reset password'),
  '/auth/callback': tk('Signing in'),
  '/dashboard': tk('Dashboard'),
  '/scan': tk('Scan a bin'),
  '/admin': tk('Operations console'),
  '/counter': tk('Payment counter'),
  '/map': tk('Bin map'),
  '/about': tk('About'),
  '/leagues': tk('Campus leagues'),
  '/bin-display': tk('Bin screen'),
  '/profile': tk('My profile'),
  '/settings': tk('Settings'),
};

// Per-page tab titles (screen readers announce them) and start each new page at the top.
function RouteEffects() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  useEffect(() => {
    const title = TITLES[pathname];
    document.title = title ? `${t(title)} · ${BRAND_NAME}` : `${BRAND_NAME} · ${t('Scan. Sort. Earn.')}`;
  }, [pathname, t]);
  // 'instant' overrides the page-wide smooth scrolling: the new page should simply start at the top.
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname]);
  return null;
}

// UI-level guard only. The API independently rejects missing/invalid sessions and wrong roles.
function RequireAuth({ roles, children }) {
  const { status, profile, profileStatus, home } = useAuth();
  if (status === 'loading') return <FullPageLoader />;
  if (status === 'signedOut') return <Navigate to="/login" replace />;
  if (roles) {
    if (profileStatus === 'error') return <ProfileLoadError />;
    if (profileStatus !== 'ready') return <FullPageLoader />;
    if (!roles.includes(profile.role)) return <Navigate to={home} replace />;
  }
  return children;
}

function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={300}>
          <BrowserRouter>
            <RouteEffects />
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<AuthPage />} />
                <Route path="/register" element={<AuthPage />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
                <Route path="/scan" element={<RequireAuth><Scanner /></RequireAuth>} />
                <Route path="/admin" element={<RequireAuth roles={['admin']}><Admin /></RequireAuth>} />
                <Route path="/counter" element={<RequireAuth roles={['admin', 'vendor']}><Counter /></RequireAuth>} />
                <Route path="/profile" element={<RequireAuth roles={['user', 'vendor', 'admin']}><Profile /></RequireAuth>} />
                <Route path="/settings" element={<RequireAuth roles={['user', 'vendor', 'admin']}><Profile /></RequireAuth>} />
                <Route path="/map" element={<BinMap />} />
                <Route path="/about" element={<About />} />
                <Route path="/leagues" element={<Leagues />} />
                <Route path="/leaderboard" element={<Navigate to="/leagues" replace />} />
                <Route path="/bin-display" element={<BinDisplay />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            <Toaster />
            <AuthTransitionOverlay />
          </BrowserRouter>
          </TooltipProvider>
          </MotionConfig>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
export default App;
