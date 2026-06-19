import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { RealtimeProvider } from './context/RealtimeContext.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import StudentRequests from './pages/StudentRequests.jsx';
import ActiveStudents from './pages/ActiveStudents.jsx';
import MonitoringPage from './pages/MonitoringPage.jsx';
import ViolationsPage from './pages/ViolationsPage.jsx';
import Screenshots from './pages/Screenshots.jsx';
import ActivityLogs from './pages/ActivityLogs.jsx';
import Warnings from './pages/Warnings.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SessionDetailsPage from './pages/SessionDetailsPage.jsx';
import Recordings from './pages/Recordings.jsx';
import Settings from './pages/Settings.jsx';
import StudentDetails from './pages/StudentDetails.jsx';
import Analytics from './pages/Analytics.jsx';
import InsightsPage from './pages/InsightsPage.jsx';
import SystemHealthPage from './pages/SystemHealthPage.jsx';
import Exams from './pages/Exams.jsx';
import FaceMonitoringPage from './pages/FaceMonitoringPage.jsx';
import AIMonitoringPage from './pages/AIMonitoringPage.jsx';
import AuditLogs from './pages/AuditLogs.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <RealtimeProvider>
              <DashboardLayout />
            </RealtimeProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="requests" element={<StudentRequests />} />
        <Route path="active" element={<ActiveStudents />} />
        <Route path="monitoring" element={<MonitoringPage />} />
        <Route path="violations" element={<ViolationsPage />} />
        <Route path="screenshots" element={<Screenshots />} />
        <Route path="logs" element={<ActivityLogs />} />
        <Route path="warnings" element={<Warnings />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="sessions/:id" element={<SessionDetailsPage />} />
        <Route path="recordings" element={<Recordings />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="insights" element={<InsightsPage />} />
        <Route path="system-health" element={<SystemHealthPage />} />
        <Route path="exams" element={<Exams />} />
        <Route path="face-monitoring" element={<FaceMonitoringPage />} />
        <Route path="ai-monitoring" element={<AIMonitoringPage />} />
        <Route path="audit-logs" element={<AuditLogs />} />
        <Route path="settings" element={<Settings />} />
        <Route path="students/:studentId" element={<StudentDetails />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
