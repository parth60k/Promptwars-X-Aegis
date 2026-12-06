import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppFooter } from "./components/AppFooter";
import { AppHeader } from "./components/AppHeader";
import { LanguageProvider } from "./lib/i18n";
import { DiscoveryPage } from "./pages/DiscoveryPage";
import { OnboardPage } from "./pages/OnboardPage";
import { PhasePlaceholderPage } from "./pages/PhasePlaceholderPage";
import { PublicWorkerProfilePage } from "./pages/PublicWorkerProfilePage";
import { VerifyProjectPage } from "./pages/VerifyProjectPage";
import { WorkerEditPage } from "./pages/WorkerEditPage";
import { WorkerProfilePage } from "./pages/WorkerProfilePage";

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-canvas text-ink">
          <AppHeader />
          <div className="flex-1">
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
          </div>
          <AppFooter />
        </div>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
