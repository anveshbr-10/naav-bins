import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { LogoMark } from '@/brand';
import { useI18n } from '@/i18n';
import { useAuthTransition, hideAuthTransition } from '@/lib/authTransition';
import { EASE_OUT } from '@/lib/motion';

// How long the destination page sits under the cover before it fades, so its own
// entrance animation and any skeleton have settled.
const SETTLE_MS = 120;
// Never leave the cover up indefinitely (e.g. a redirect landed somewhere unexpected).
const MAX_MS = 15000;

// Colours follow the theme: mint with forest text in light mode, deep green in dark mode.
export default function AuthTransitionOverlay() {
  const transition = useAuthTransition();
  const { pathname } = useLocation();
  const { t } = useI18n();

  useEffect(() => {
    if (!transition) return undefined;
    const arrived = transition.target && pathname === transition.target;
    const id = setTimeout(hideAuthTransition, arrived ? SETTLE_MS : MAX_MS);
    return () => clearTimeout(id);
  }, [transition, pathname]);

  return (
    <AnimatePresence>
      {transition && (
        <motion.div
          key="auth-transition"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.25, ease: EASE_OUT } }}
          className="fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-5 px-6 text-center bg-[#eef5f0] text-[#0f3d2e] dark:bg-[#0d2a1a] dark:text-white"
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, transition: { duration: 0.3, ease: EASE_OUT } }}
            exit={{ scale: 1.05, opacity: 0, transition: { duration: 0.25 } }}
            className="relative"
          >
            <span className="absolute inset-0 rounded-full bg-[#3cbf63]/25 dark:bg-green-400/25 animate-ping" aria-hidden="true" />
            <LogoMark size={64} />
          </motion.div>
          <motion.p
            initial={{ y: 6, opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: { delay: 0.1, duration: 0.25, ease: EASE_OUT } }}
            className="font-semibold text-[#0f3d2e]/90 dark:text-white/90 max-w-xs"
          >
            {t(transition.message)}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
