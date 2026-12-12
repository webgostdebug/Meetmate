import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { RequireAuth, PublicOnly } from './components/RouteGuards'
import PublicLayout from './layouts/PublicLayout'
import AppLayout from './layouts/AppLayout'

const Landing = lazy(() => import('./pages/Landing'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Groups = lazy(() => import('./pages/Groups'))
const GroupDetails = lazy(() => import('./pages/GroupDetails'))
const PollDetails = lazy(() => import('./pages/PollDetails'))
const MapPage = lazy(() => import('./pages/MapPage'))
const Discover = lazy(() => import('./pages/Discover'))
const Outings = lazy(() => import('./pages/Outings'))
const OutingDetails = lazy(() => import('./pages/OutingDetails'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Profile = lazy(() => import('./pages/Profile'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Expenses = lazy(() => import('./pages/Expenses'))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="p-8 text-center text-sm font-bold text-slate-500">Loading MeetMate... ✨</div>}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
          </Route>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="groups" element={<Groups />} />
              <Route path="groups/:id" element={<GroupDetails />} />
              <Route path="groups/:id/expenses" element={<Expenses />} />
              <Route path="polls/:id" element={<PollDetails />} />
              <Route path="map" element={<MapPage />} />
              <Route path="discover" element={<Discover />} />
              <Route path="outings" element={<Outings />} />
              <Route path="outings/:id" element={<OutingDetails />} />
              <Route path="calendar" element={<Calendar />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
