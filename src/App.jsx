import { MotionConfig } from 'motion/react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { LangProvider } from './context/LangContext.jsx'
import About from './pages/About.jsx'
import BackupReports from './pages/BackupReports.jsx'
import CustomerLedger from './pages/CustomerLedger.jsx'
import CustomerLookup from './pages/CustomerLookup.jsx'
import CustomerPortal from './pages/CustomerPortal.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Home from './pages/Home.jsx'
import Login from './pages/Login.jsx'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <LangProvider>
            <Routes>
              {/* Public Pages */}
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/check" element={<CustomerLookup />} />
              <Route path="/c/:token" element={<CustomerPortal />} />
              <Route path="/login" element={<Login />} />

              {/* Protected Owner Routes */}
              <Route
                path="/owner"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/customer/:id"
                element={
                  <ProtectedRoute>
                    <CustomerLedger />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/owner/reports"
                element={
                  <ProtectedRoute>
                    <BackupReports />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </LangProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}
