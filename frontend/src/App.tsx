import { BrowserRouter } from 'react-router-dom';
import { AppHeader, Footer, PageContainer } from './components/layout';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100 selection:bg-brand-500/30 selection:text-brand-200">
        <AppHeader />
        <PageContainer>
          <AppRoutes />
        </PageContainer>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
