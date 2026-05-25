import { Routes, Route, Navigate } from 'react-router'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import AppLayout from './pages/app/AppLayout'
import CalendarView from './pages/app/CalendarView'
import LandscapeView from './pages/app/LandscapeView'
import AIView from './pages/app/AIView'
import InsightView from './pages/app/InsightView'
import SettingsView from './pages/app/SettingsView'
import AdminDashboard from './pages/admin/Dashboard'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<Navigate to="calendar" replace />} />
        <Route path="calendar" element={<CalendarView />} />
        <Route path="landscape" element={<LandscapeView />} />
        <Route path="ai" element={<AIView />} />
        <Route path="insight" element={<InsightView />} />
        <Route path="settings" element={<SettingsView />} />
      </Route>
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
