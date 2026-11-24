import { Routes, Route } from 'react-router-dom';
import {
  DashboardPlaceholder,
  InterviewPlaceholder,
  PresentationPlaceholder,
  ReportsPlaceholder,
  SettingsPlaceholder,
  DiagnosticsPage,
  NotFoundPlaceholder,
} from '../pages';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPlaceholder />} />
      <Route path="/interview" element={<InterviewPlaceholder />} />
      <Route path="/presentation" element={<PresentationPlaceholder />} />
      <Route path="/reports" element={<ReportsPlaceholder />} />
      <Route path="/settings" element={<SettingsPlaceholder />} />
      <Route path="/diagnostics" element={<DiagnosticsPage />} />
      <Route path="*" element={<NotFoundPlaceholder />} />
    </Routes>
  );
}
