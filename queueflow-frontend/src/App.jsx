import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import ToastContainer from './components/ToastContainer';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CentreDetailPage from './pages/CentreDetailPage';
import CustomerDashboard from './pages/CustomerDashboard';
import LiveQueueTrackerPage from './pages/LiveQueueTrackerPage';
import ProviderDashboard from './pages/ProviderDashboard';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-slate-50">
            <Navbar />
            <main>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/centres/:centreId" element={<CentreDetailPage />} />
                <Route path="/queue/centre/:centreId" element={<LiveQueueTrackerPage />} />

                <Route
                  path="/customer"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER']}>
                      <CustomerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/queue/appointment/:appointmentId"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER']}>
                      <LiveQueueTrackerPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/provider"
                  element={
                    <ProtectedRoute allowedRoles={['PROVIDER']}>
                      <ProviderDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <ToastContainer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
