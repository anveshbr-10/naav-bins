import { lazy } from 'react';

// Code for each page, loaded on demand. The same loaders are used to fetch a page ahead of time
// when a visitor hovers or focuses a link to it, so most navigations open instantly.
const loaders = {
  '/about': () => import('./about'),
  '/dashboard': () => import('./dashboard'),
  '/scan': () => import('./scanner'),
  '/admin': () => import('./admin/AdminConsole'),
  '/counter': () => import('./counter'),
  '/leagues': () => import('./leaderboard'),
  '/map': () => import('./binMap'),
  '/bin-display': () => import('./binDisplay'),
  '/profile': () => import('./profile'),
  '/settings': () => import('./profile'),
  '/login': () => import('./auth'),
  '/register': () => import('./auth'),
};

export const pages = {
  About: lazy(loaders['/about']),
  Dashboard: lazy(loaders['/dashboard']),
  Scanner: lazy(loaders['/scan']),
  Admin: lazy(loaders['/admin']),
  Counter: lazy(loaders['/counter']),
  Leagues: lazy(loaders['/leagues']),
  BinMap: lazy(loaders['/map']),
  BinDisplay: lazy(loaders['/bin-display']),
  Profile: lazy(loaders['/profile']),
  // One component for both URLs, so moving between sign in and sign up never remounts the page.
  AuthPage: lazy(loaders['/login']),
};

const started = new Set();

// Start downloading a page's code. Safe to call repeatedly; failures are ignored here and
// surface normally if the visitor actually opens the page.
export function prefetchRoute(to) {
  const path = typeof to === 'string' ? to.split(/[?#]/)[0] : to?.pathname;
  const load = loaders[path];
  if (!load || started.has(path)) return;
  started.add(path);
  load().catch(() => started.delete(path));
}

// Props to spread on a <Link>/<NavLink> so its page is fetched on hover, focus or touch.
export function prefetchProps(to) {
  const go = () => prefetchRoute(to);
  return { onMouseEnter: go, onFocus: go, onTouchStart: go };
}
