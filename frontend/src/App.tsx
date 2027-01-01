import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { OfflineProvider } from './contexts/OfflineContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { LoginPage } from './pages/Login/LoginPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { ExaminationsPage } from './pages/Examination/ExaminationsPage';
import { SyllabusPage } from './pages/Syllabus/SyllabusPage';
import { StudyPlannerPage } from './pages/StudyPlanner/StudyPlannerPage';
import { DailyProgressPage } from './pages/Progress/DailyProgressPage';
import { TestTypesPage } from './pages/TestTypes/TestTypesPage';
import { TestsPage } from './pages/Tests/TestsPage';
import { TestAttemptPage } from './pages/Tests/TestAttemptPage';
import { TestHistoryPage } from './pages/TestHistory/TestHistoryPage';
import { RevisionPage } from './pages/Revision/RevisionPage';
import { CalendarPage } from './pages/Calendar/CalendarPage';
import { GoalsPage } from './pages/Goals/GoalsPage';
import { NotesPage } from './pages/Notes/NotesPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { NotificationsPage } from './pages/Notifications/NotificationsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { UserManagementPage } from './pages/UserManagement/UserManagementPage';

const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ProtectedRoute>
    <Layout>{children}</Layout>
  </ProtectedRoute>
);

export const App: React.FC = () => (
  <ThemeProvider>
    <ToastProvider>
      <AuthProvider>
        <OfflineProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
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
        </BrowserRouter>
      </OfflineProvider>
    </AuthProvider>
    </ToastProvider>
  </ThemeProvider>
);

export default App;
