import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppFooter } from "./components/AppFooter";
import { AppHeader } from "./components/AppHeader";
import { LanguageProvider } from "./lib/i18n";
import { DiscoveryPage } from "./pages/DiscoveryPage";

const OnboardPage = lazy(() =>
  import("./pages/OnboardPage").then((m) => ({ default: m.OnboardPage }))
);
const WorkerProfilePage = lazy(() =>
  import("./pages/WorkerProfilePage").then((m) => ({ default: m.WorkerProfilePage }))
);
const PublicWorkerProfilePage = lazy(() =>
  import("./pages/PublicWorkerProfilePage").then((m) => ({
    default: m.PublicWorkerProfilePage,
  }))
);
const WorkerEditPage = lazy(() =>
  import("./pages/WorkerEditPage").then((m) => ({ default: m.WorkerEditPage }))
);
const VerifyProjectPage = lazy(() =>
  import("./pages/VerifyProjectPage").then((m) => ({ default: m.VerifyProjectPage }))
);
const PhasePlaceholderPage = lazy(() =>
  import("./pages/PhasePlaceholderPage").then((m) => ({
    default: m.PhasePlaceholderPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <main className="mx-auto max-w-[1140px] px-4 py-10 md:px-8">
      <div className="editorial-card p-6 text-sm text-muted">Loading…</div>
    </main>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-canvas text-ink">
          <AppHeader />
          <div className="flex-1">
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<DiscoveryPage />} />
                <Route path="/onboard" element={<OnboardPage />} />
                <Route path="/worker/:publicId" element={<WorkerProfilePage />} />
                <Route path="/worker/:publicId/public" element={<PublicWorkerProfilePage />} />
                <Route path="/worker/:publicId/edit" element={<WorkerEditPage />} />
                <Route path="/verify/:token" element={<VerifyProjectPage />} />
                <Route
                  path="*"
                  element={
                    <PhasePlaceholderPage
                      title="Page not found"
                      phase="404"
                      summary="The requested route does not exist in USTAAD."
                    />
                  }
                />
              </Routes>
            </Suspense>
          </div>
          <AppFooter />
        </div>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
