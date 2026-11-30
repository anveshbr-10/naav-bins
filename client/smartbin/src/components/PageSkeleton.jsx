import React from 'react';
import { useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';

// Placeholder shaped like a typical page: heading, a row of stat cards and a content block.
export function ContentSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t('Loading…')} className="max-w-6xl mx-auto w-full px-4 py-8 space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-8 w-56 rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

// Placeholder for the sign-in pages, which sit on the dark brand background.
function AuthSkeleton() {
  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#eef5f0] dark:bg-[#0d2a1a] p-4">
      <div className="bg-card w-full max-w-md rounded-3xl shadow-2xl p-8 space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}

const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password', '/auth/callback'];

// Suspense fallback while a page's code downloads. Shows a navbar-shaped bar plus content
// placeholders instead of a blank screen with a spinner.
export default function RouteFallback() {
  const { pathname } = useLocation();
  if (AUTH_PATHS.includes(pathname)) return <AuthSkeleton />;
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="sticky top-0 h-16 border-b border-border bg-card/90 backdrop-blur flex items-center px-4">
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
      </div>
      <ContentSkeleton />
    </div>
  );
}
