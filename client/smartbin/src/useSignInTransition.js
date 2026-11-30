import { useEffect } from 'react';
import { useAuth } from './authContext';
import { tk } from './i18n';
import { prefetchRoute } from './routes';
import { showAuthTransition, hideAuthTransition } from './lib/authTransition';

const SIGNING_IN = tk('Signing you in… (the server may take up to 30 seconds to wake up)');

// On the sign-in screens: once a session exists, cover the screen with the branded transition
// until the account's home page (dashboard, counter or console) is on screen.
export default function useSignInTransition() {
  const { status, profileStatus, home } = useAuth();
  useEffect(() => {
    if (status !== 'signedIn') return;
    if (profileStatus === 'error') { hideAuthTransition(); return; }
    const ready = profileStatus === 'ready';
    if (ready) prefetchRoute(home);
    showAuthTransition(SIGNING_IN, ready ? home : null);
  }, [status, profileStatus, home]);
}

// Placeholder rendered under the cover so nothing light flashes before it fades in.
export const SIGN_IN_BACKDROP_CLASS = 'min-h-dvh bg-[#eef5f0] dark:bg-[#0d2a1a]';
