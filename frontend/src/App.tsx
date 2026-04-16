import { ReactNode, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import ExamCreator from './components/ExamCreator';
import PaperPreview from './components/PaperPreview';
import PastPapersLibrary from './components/PastPapersLibrary';
import StudentExam from './components/StudentExam';
import AutoEvaluation from './components/AutoEvaluation';
import TeacherReview from './components/TeacherReview';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import Login from './components/Login';
import StudentOverview from './components/StudentOverview';

const logoUrl = '/exam-ai-logo.png';

type UserRole = 'teacher' | 'student';
interface UserSession {
  email: string;
  username: string;
  role: UserRole;
}

const navLinksByRole: Record<UserRole, Array<{ path: string; label: string; icon: string }>> = {
  teacher: [
    { path: '/', label: 'Exam Creator', icon: '🧠' },
    { path: '/preview', label: 'Paper Preview', icon: '📄' },
    { path: '/library', label: 'Past Papers', icon: '📚' },
    { path: '/overview', label: 'Student Overview', icon: '🧾' },
    { path: '/student', label: 'Students Examination', icon: '🧑‍🎓' },
    { path: '/results', label: 'Student Results', icon: '📝' },
    { path: '/review', label: 'Teacher Review', icon: '🧑‍🏫' },
    { path: '/analytics', label: 'Analytics', icon: '📊' },
  ],
  student: [
    { path: '/overview', label: 'Student Overview', icon: '🧾' },
    { path: '/student', label: 'Students Examination', icon: '🧑‍🎓' },
    { path: '/results', label: 'Exam Results & Answer Sheet', icon: '📝' },
    { path: '/library', label: 'Past Exam Papers', icon: '📚' },
    { path: '/analytics', label: 'Analytics', icon: '📊' },
  ],
};

const authStorageKey = 'exam-ai-user';

function RequireAuth({ children, user }: { children: ReactNode; user: UserSession | null }) {
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function RequireRole({
  children,
  user,
  roles,
}: {
  children: ReactNode;
  user: UserSession | null;
  roles: UserRole[];
}) {
  if (!user) return <Navigate to="/login" replace />;
  return roles.includes(user.role) ? <>{children}</> : <Navigate to={user.role === 'teacher' ? '/' : '/student'} replace />;
}

export default function App() {
  const [user, setUser] = useState<UserSession | null>(() => {
    const stored = localStorage.getItem(authStorageKey);
    if (!stored) return null;
    try {
      const parsed = JSON.parse(stored) as UserSession;
      if (
        parsed
        && (parsed.role === 'teacher' || parsed.role === 'student')
        && typeof parsed.username === 'string'
        && typeof parsed.email === 'string'
      ) {
        return parsed;
      }
      return null;
    } catch {
      // Clears legacy plain-string login values from previous app versions.
      localStorage.removeItem(authStorageKey);
      return null;
    }
  });

  const navItems = useMemo(
    () => (user ? navLinksByRole[user.role] : [{ path: '/login', label: 'Login', icon: '🔐' }]),
    [user],
  );

  function handleLogin(session: UserSession) {
    setUser(session);
    localStorage.setItem(authStorageKey, JSON.stringify(session));
  }

  function handleLogout() {
    import('./api').then(({ api }) => {
      if (user?.email) {
        api.logout({ email: user.email }).catch(() => {
          // ignore logout errors
        });
      }
    }).catch(() => {
      // ignore
    });
    setUser(null);
    localStorage.removeItem(authStorageKey);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-logo-container">
          <img src={logoUrl} alt="AI Exam Platform" className="brand-logo" />
          <div>
            <div className="brand">Exam AI Platform</div>
            <div className="brand-tag">Smart exam paper generation</div>
          </div>
        </div>
        <nav>
          {navItems.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              <span className="nav-icon" aria-hidden="true">
                {link.icon}
              </span>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">
        <div className="topbar">
          <div />
          <div className="topbar-right">
            {user ? (
              <>
                <span className="topbar-user">
                  {user.username} ({user.role})
                </span>
                <button type="button" className="secondary" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <NavLink to="/login" className="nav-link" style={{ padding: 10, borderRadius: 12 }}>
                🔐 Login
              </NavLink>
            )}
          </div>
        </div>
        <Routes>
          <Route path="/login" element={<Login onLogin={handleLogin} />} />
          <Route
            path="/*"
            element={
              <RequireAuth user={user}>
                <Routes>
                  <Route path="/" element={<RequireRole user={user} roles={['teacher']}><ExamCreator /></RequireRole>} />
                  <Route path="/preview" element={<RequireRole user={user} roles={['teacher']}><PaperPreview /></RequireRole>} />
                  <Route path="/library" element={<RequireRole user={user} roles={['teacher', 'student']}><PastPapersLibrary /></RequireRole>} />
                  <Route path="/overview" element={<RequireRole user={user} roles={['teacher', 'student']}><StudentOverview studentId={user?.email ?? 'student@email.com'} viewerRole={user?.role ?? 'student'} /></RequireRole>} />
                  <Route path="/review" element={<RequireRole user={user} roles={['teacher']}><TeacherReview /></RequireRole>} />
                  <Route path="/analytics" element={<RequireRole user={user} roles={['teacher', 'student']}><AnalyticsDashboard /></RequireRole>} />
                  <Route path="/student" element={<RequireRole user={user} roles={['student', 'teacher']}><StudentExam studentId={user?.email ?? 'student@email.com'} /></RequireRole>} />
                  <Route path="/results" element={<RequireRole user={user} roles={['student', 'teacher']}><AutoEvaluation studentId={user?.email ?? 'student@email.com'} viewerRole={user?.role ?? 'student'} /></RequireRole>} />
                  <Route path="*" element={<Navigate to={user?.role === 'teacher' ? '/' : '/student'} replace />} />
                </Routes>
              </RequireAuth>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
