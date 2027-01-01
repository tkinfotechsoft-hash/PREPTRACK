import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { OfflineProvider } from './contexts/OfflineContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { Layout } from './components/layout/Layout';

const LoginPage = lazy(() => import('./pages/Login/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/Dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ExaminationsPage = lazy(() => import('./pages/Examination/ExaminationsPage').then((m) => ({ default: m.ExaminationsPage })));
const SyllabusPage = lazy(() => import('./pages/Syllabus/SyllabusPage').then((m) => ({ default: m.SyllabusPage })));
const StudyPlannerPage = lazy(() => import('./pages/StudyPlanner/StudyPlannerPage').then((m) => ({ default: m.StudyPlannerPage })));
const DailyProgressPage = lazy(() => import('./pages/Progress/DailyProgressPage').then((m) => ({ default: m.DailyProgressPage })));
const TestTypesPage = lazy(() => import('./pages/TestTypes/TestTypesPage').then((m) => ({ default: m.TestTypesPage })));
const TestsPage = lazy(() => import('./pages/Tests/TestsPage').then((m) => ({ default: m.TestsPage })));
const TestAttemptPage = lazy(() => import('./pages/Tests/TestAttemptPage').then((m) => ({ default: m.TestAttemptPage })));
const TestHistoryPage = lazy(() => import('./pages/TestHistory/TestHistoryPage').then((m) => ({ default: m.TestHistoryPage })));
const RevisionPage = lazy(() => import('./pages/Revision/RevisionPage').then((m) => ({ default: m.RevisionPage })));
const CalendarPage = lazy(() => import('./pages/Calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const GoalsPage = lazy(() => import('./pages/Goals/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const NotesPage = lazy(() => import('./pages/Notes/NotesPage').then((m) => ({ default: m.NotesPage })));
const ReportsPage = lazy(() => import('./pages/Reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const NotificationsPage = lazy(() => import('./pages/Notifications/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const UserManagementPage = lazy(() => import('./pages/UserManagement/UserManagementPage').then((m) => ({ default: m.UserManagementPage })));

const PageLoader = () => (
  <div className="erp-card p-card text-muted text-sm" style={{ textAlign: 'center' }}>
    Loading...
  </div>
);

const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ProtectedRoute>
    <Layout>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </Layout>
  </ProtectedRoute>
);

export const App: React.FC = () => (
  <ThemeProvider>
    <ToastProvider>
      <AuthProvider>
        <OfflineProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/" element={<ProtectedLayout><DashboardPage /></ProtectedLayout>} />
                <Route path="/examinations" element={<ProtectedLayout><ExaminationsPage /></ProtectedLayout>} />
                <Route path="/syllabus" element={<ProtectedLayout><SyllabusPage /></ProtectedLayout>} />
                <Route path="/study-planner" element={<ProtectedLayout><StudyPlannerPage /></ProtectedLayout>} />
                <Route path="/daily-progress" element={<ProtectedLayout><DailyProgressPage /></ProtectedLayout>} />
                <Route path="/test-types" element={<ProtectedLayout><TestTypesPage /></ProtectedLayout>} />
                <Route path="/tests" element={<ProtectedLayout><TestsPage /></ProtectedLayout>} />
                <Route path="/tests/:id/attempt" element={<ProtectedLayout><TestAttemptPage /></ProtectedLayout>} />
                <Route path="/test-history" element={<ProtectedLayout><TestHistoryPage /></ProtectedLayout>} />
                <Route path="/revisions" element={<ProtectedLayout><RevisionPage /></ProtectedLayout>} />
                <Route path="/calendar" element={<ProtectedLayout><CalendarPage /></ProtectedLayout>} />
                <Route path="/goals" element={<ProtectedLayout><GoalsPage /></ProtectedLayout>} />
                <Route path="/notes" element={<ProtectedLayout><NotesPage /></ProtectedLayout>} />
                <Route path="/reports" element={<ProtectedLayout><ReportsPage /></ProtectedLayout>} />
                <Route path="/notifications" element={<ProtectedLayout><NotificationsPage /></ProtectedLayout>} />
                <Route path="/settings" element={<ProtectedLayout><SettingsPage /></ProtectedLayout>} />
                <Route path="/user-management" element={<ProtectedLayout><UserManagementPage /></ProtectedLayout>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </OfflineProvider>
      </AuthProvider>
    </ToastProvider>
  </ThemeProvider>
);

export default App;
