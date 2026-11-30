import { useSyncExternalStore } from 'react';

// A full-screen branded cover shown while signing in or out. It hides the in-between screens
// (protected pages redirecting, history being rewound, the next page loading) and fades away
// once the destination page is on screen.
// state: null | { message, target }  (target = path that ends the transition)
let state = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export function showAuthTransition(message, target) {
  state = { message, target };
  emit();
}

export function hideAuthTransition() {
  if (!state) return;
  state = null;
  emit();
}

export function useAuthTransition() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
    () => null,
  );
}
