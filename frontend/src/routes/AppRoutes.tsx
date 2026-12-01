import { Routes, Route } from 'react-router-dom';
import {
  DashboardPlaceholder,
  LiveInterviewPage,
  PresentationPage,
  ReportsPlaceholder,
  SettingsPlaceholder,
  DiagnosticsPage,
  NotFoundPlaceholder,
} from '../pages';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPlaceholder />} />
      <Route path="/interview" element={<LiveInterviewPage />} />
      <Route path="/presentation" element={<PresentationPage />} />
      <Route path="/reports" element={<ReportsPlaceholder />} />
      <Route path="/settings" element={<SettingsPlaceholder />} />
      <Route path="/diagnostics" element={<DiagnosticsPage />} />
      <Route path="*" element={<NotFoundPlaceholder />} />
    </Routes>
  );
}
