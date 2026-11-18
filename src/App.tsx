import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Profile from './pages/Profile';
import Projects from './pages/Projects';
import Portfolio from './pages/Portfolio';
import {InvitationDetail, JobDetail, Notifications} from './pages/Notifications';
import Tasks from './pages/Tasks';
import {legacyDestination} from './lib/routes';
import Login from './pages/Login';

export default function App() {
  const location = useLocation();
  const legacy = legacyDestination(location.hash);
  if (legacy) return <Navigate to={legacy} replace />;
  return <Routes>
    <Route path="login" element={<Login />} />
    <Route element={<Layout />}>
      <Route index element={<Home />} />
      <Route path="profile" element={<Profile />} />
      <Route path="projects" element={<Projects />} />
      <Route path="portfolio" element={<Portfolio />} />
      <Route path="notifications" element={<Notifications />} />
      <Route path="invitations/:id" element={<InvitationDetail />} />
      <Route path="jobs/:id" element={<JobDetail />} />
      <Route path="tasks" element={<Tasks />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>;
}
