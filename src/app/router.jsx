import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { LandingPage } from '@/pages/LandingPage';

const ImportPage = lazy(() =>
  import('@/pages/ImportPage').then((mod) => ({ default: mod.ImportPage }))
);
const ChooseTypePage = lazy(() =>
  import('@/pages/ChooseTypePage').then((mod) => ({ default: mod.ChooseTypePage }))
);
const AnalysisPage = lazy(() =>
  import('@/pages/AnalysisPage').then((mod) => ({ default: mod.AnalysisPage }))
);
const WrappedPage = lazy(() =>
  import('@/pages/WrappedPage').then((mod) => ({ default: mod.WrappedPage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((mod) => ({ default: mod.NotFoundPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-sm text-ink-muted">
      Loading...
    </div>
  );
}

export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route
          path="/"
          element={
            <AppLayout>
              <LandingPage />
            </AppLayout>
          }
        />
        <Route
          path="/import"
          element={
            <AppLayout>
              <ImportPage />
            </AppLayout>
          }
        />
        <Route
          path="/choose-type"
          element={
            <AppLayout>
              <ChooseTypePage />
            </AppLayout>
          }
        />
        <Route
          path="/analysis"
          element={
            <AppLayout>
              <AnalysisPage />
            </AppLayout>
          }
        />
        <Route path="/wrapped" element={<WrappedPage />} />
        <Route
          path="*"
          element={
            <AppLayout>
              <NotFoundPage />
            </AppLayout>
          }
        />
      </Routes>
    </Suspense>
  );
}
