// One set of timings for every animation in the app, so motion feels consistent.
// Kept subtle on purpose: short fades and small offsets, never large slides or bounces.

export const EASE_OUT = [0.22, 1, 0.36, 1];

export const DURATION = {
  fast: 0.15,
  base: 0.22,
  slow: 0.32,
};

// Page content entering after a route change.
export const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
};

// Shared-layout indicator under the active nav link.
export const indicatorTransition = { type: 'spring', stiffness: 500, damping: 40, mass: 0.8 };

// Lists whose items appear one after another.
export const listVariants = {
  animate: { transition: { staggerChildren: 0.04 } },
};
export const itemVariants = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_OUT } },
};
