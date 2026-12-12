import type {ReactNode} from 'react';
import {Navigate, Route, Routes, useLocation} from 'react-router-dom';
import Layout from './components/Layout';
import type {UserRole} from './features/types';
import {legacyDestination} from './lib/routes';
import Applications from './pages/Applications';
import {CompaniesList, CompanyPublicDetail} from './pages/Companies';
import Home from './pages/Home';
import {InternshipDetail, InternshipsSearch} from './pages/Internships';
import Login from './pages/Login';
import Matching from './pages/Matching';
import Messages from './pages/Messages';
import {InvitationDetail, Notifications} from './pages/Notifications';
import Portfolio from './pages/Portfolio';
import Profile from './pages/Profile';
import Projects from './pages/Projects';
import Tasks from './pages/Tasks';
import CompanyApplications from './pages/company/CompanyApplications';
import CompanyCandidates from './pages/company/CompanyCandidates';
import CompanyDashboard from './pages/company/CompanyDashboard';
import CompanyInternships from './pages/company/CompanyInternships';
import CompanyProfile from './pages/company/CompanyProfile';
import CompanyScouts from './pages/company/CompanyScouts';
import CompanyTasksAndEvals from './pages/company/CompanyTasksAndEvals';
import {useApp} from './state/AppContext';

function RequireRole({role, children}: {role: UserRole; children: ReactNode}) {
  const {user} = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    return <Navigate to={user.role === 'company' ? '/company' : '/'} replace />;
  }
  return <>{children}</>;
}

function RoleFallback() {
  const {user} = useApp();
  return <Navigate to={user?.role === 'company' ? '/company' : '/'} replace />;
}

export default function App() {
  const location = useLocation();
  const legacy = legacyDestination(location.hash);
  if (legacy) return <Navigate to={legacy} replace />;

  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route element={<Layout />}>
        <Route index element={<RequireRole role="student"><Home /></RequireRole>} />
        <Route path="profile" element={<RequireRole role="student"><Profile /></RequireRole>} />
        <Route path="projects" element={<RequireRole role="student"><Projects /></RequireRole>} />
        <Route path="internships" element={<RequireRole role="student"><InternshipsSearch /></RequireRole>} />
        <Route path="internships/:id" element={<RequireRole role="student"><InternshipDetail /></RequireRole>} />
        <Route path="jobs/:id" element={<RequireRole role="student"><InternshipDetail /></RequireRole>} />
        <Route path="companies" element={<RequireRole role="student"><CompaniesList /></RequireRole>} />
        <Route path="companies/:id" element={<RequireRole role="student"><CompanyPublicDetail /></RequireRole>} />
        <Route path="matching" element={<RequireRole role="student"><Matching /></RequireRole>} />
        <Route path="applications" element={<RequireRole role="student"><Applications /></RequireRole>} />
        <Route path="notifications" element={<RequireRole role="student"><Notifications /></RequireRole>} />
        <Route path="invitations/:id" element={<RequireRole role="student"><InvitationDetail /></RequireRole>} />
        <Route path="messages" element={<RequireRole role="student"><Messages /></RequireRole>} />
        <Route path="tasks" element={<RequireRole role="student"><Tasks /></RequireRole>} />

        <Route path="portfolio" element={<Portfolio />} />

        <Route path="company" element={<RequireRole role="company"><CompanyDashboard /></RequireRole>} />
        <Route path="company/profile" element={<RequireRole role="company"><CompanyProfile /></RequireRole>} />
        <Route path="company/internships" element={<RequireRole role="company"><CompanyInternships /></RequireRole>} />
        <Route path="company/candidates" element={<RequireRole role="company"><CompanyCandidates /></RequireRole>} />
        <Route path="company/applications" element={<RequireRole role="company"><CompanyApplications /></RequireRole>} />
        <Route path="company/scouts" element={<RequireRole role="company"><CompanyScouts /></RequireRole>} />
        <Route path="company/messages" element={<RequireRole role="company"><Messages /></RequireRole>} />
        <Route path="company/tasks" element={<RequireRole role="company"><CompanyTasksAndEvals /></RequireRole>} />

        <Route path="*" element={<RoleFallback />} />
      </Route>
    </Routes>
  );
}
