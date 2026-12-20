import { Routes, Route } from 'react-router-dom';
import {
  DashboardPlaceholder,
  DeckLibraryPage,
  LiveInterviewPage,
  PresentationPage,
  ReportsPage,
  SettingsPlaceholder,
  DiagnosticsPage,
  LoginPage,
  RegisterPage,
  NotFoundPlaceholder,
} from '../pages';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPlaceholder />} />
      <Route path="/interview" element={<LiveInterviewPage />} />
      <Route path="/presentation" element={<PresentationPage />} />
      <Route path="/decks" element={<DeckLibraryPage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/settings" element={<SettingsPlaceholder />} />
      <Route path="/diagnostics" element={<DiagnosticsPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="*" element={<NotFoundPlaceholder />} />
    </Routes>
  );
}
