import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import type { UserRole } from './types';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import RoleSelectionPage from './pages/RoleSelectionPage';
import StudentDashboard from './pages/StudentDashboard';
import ScholarDashboard from './pages/ScholarDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ResourceLibraryPage from './pages/ResourceLibraryPage';
import UploadResourcePage from './pages/UploadResourcePage';
import FindScholarsPage from './pages/FindScholarsPage';
import ScholarProfilePage from './pages/ScholarProfilePage';
import UserProfilePage from './pages/UserProfilePage';
import ConnectionsPage from './pages/ConnectionsPage';
import MessagesPage from './pages/MessagesPage';
import ResearchWorkspacePage from './pages/ResearchWorkspacePage';
import ProjectDetailsPage from './pages/ProjectDetailsPage';
import PublishResearchPage from './pages/PublishResearchPage';
import TopicExplorerPage from './pages/TopicExplorerPage';
import DiscussionForumPage from './pages/DiscussionForumPage';
import NotificationsPage from './pages/NotificationsPage';
import SettingsPage from './pages/SettingsPage';
import AdminManagementPage from './pages/AdminManagementPage';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.role)) {
    const fallback =
      user.role === 'admin'
        ? '/dashboard/admin'
        : user.role === 'scholar'
        ? '/dashboard/scholar'
        : '/dashboard/student';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/role-selection"
            element={
              <ProtectedRoute>
                <RoleSelectionPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/student"
            element={
              <ProtectedRoute roles={['student', 'scholar', 'admin']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/scholar"
            element={
              <ProtectedRoute roles={['scholar']}>
                <ScholarDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="/resources" element={<ResourceLibraryPage />} />
          <Route
            path="/resources/upload"
            element={
              <ProtectedRoute>
                <UploadResourcePage />
              </ProtectedRoute>
            }
          />
          <Route path="/find-scholars" element={<FindScholarsPage />} />
          <Route path="/scholars/:id" element={<ScholarProfilePage />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <UserProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/connections"
            element={
              <ProtectedRoute>
                <ConnectionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/messages"
            element={
              <ProtectedRoute>
                <MessagesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/workspace"
            element={
              <ProtectedRoute>
                <ResearchWorkspacePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/workspace/:id"
            element={
              <ProtectedRoute>
                <ProjectDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/publish" element={<PublishResearchPage />} />
          <Route path="/explore" element={<TopicExplorerPage />} />
          <Route path="/forum" element={<DiscussionForumPage />} />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminManagementPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
