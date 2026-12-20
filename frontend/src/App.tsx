import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppHeader, Footer, PageContainer } from './components/layout';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="relative min-h-screen flex flex-col bg-canvas text-ink selection:bg-accent-tint selection:text-accent-dark">
          {/* Skip link for keyboard accessibility */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-ink focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
          >
            Skip to main content
          </a>

          <AppHeader />
          <PageContainer>
            <AppRoutes />
          </PageContainer>
          <Footer />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
