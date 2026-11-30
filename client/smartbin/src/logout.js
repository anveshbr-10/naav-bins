import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './authContext';
import { tk } from './i18n';
import { showAuthTransition } from './lib/authTransition';

// Position of the current page in this tab's history (React Router's history.state.idx).
const historyIndex = () => window.history.state?.idx ?? 0;

// Log out and drop every page visited in this tab: rewind to the first page of the site and
// replace it with the landing page. The browser's Back then leaves the site instead of
// reopening the dashboard, admin console or any other page from the signed-in session.
// A branded cover hides the redirects and history rewind, and fades out on the landing page.
// No full page reload, so the landing page appears without a white flash.
export function useLogout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return useCallback(async () => {
    showAuthTransition(tk('Signing out…'), '/');
    await signOut();
    const steps = historyIndex();
    if (steps > 0) {
      window.addEventListener('popstate', () => navigate('/', { replace: true }), { once: true });
      window.history.go(-steps);
    } else {
      navigate('/', { replace: true });
    }
  }, [signOut, navigate]);
}
