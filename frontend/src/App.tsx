import { BrowserRouter } from 'react-router-dom';
import { AppHeader, Footer, PageContainer } from './components/layout';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <div className="relative min-h-screen flex flex-col bg-canvas text-slate-100 selection:bg-brand-500/30 selection:text-brand-200">
        {/* Skip link for keyboard accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-brand-600 focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
        >
          Skip to main content
        </a>

        {/* Subtle ambient top radial wash (GPU-cheap CSS gradient) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_75%_55%_at_50%_-15%,rgba(99,102,241,0.14),rgba(6,182,212,0.04)_45%,transparent_75%)]"
        />

        <AppHeader />
        <PageContainer>
          <AppRoutes />
        </PageContainer>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
