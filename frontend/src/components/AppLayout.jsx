import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth, signOut } from '@/context/AuthContext';
import { LogOut, BookOpen, Map, BarChart2 } from 'lucide-react';

const NAV_LINKS = [
  { to: '/today',    label: 'Today',    icon: BookOpen },
  { to: '/roadmap',  label: 'Roadmap',  icon: Map },
  { to: '/progress', label: 'Progress', icon: BarChart2 },
];

export default function AppLayout({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      {/* ── Top navbar ── */}
      <nav className="sticky top-0 z-50 bg-white border-b border-stone-150">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-6">

          {/* Logo */}
          <Link to="/today" className="text-sm font-sans font-semibold text-ink tracking-wide shrink-0">
            Adapt<span className="text-brand-400">IQ</span>
          </Link>

          {/* Nav links */}
          <div className="hidden sm:flex items-center gap-1 flex-1">
            {NAV_LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-sans font-medium transition-colors ${
                    isActive
                      ? 'text-brand-400 bg-brand-50 font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-secondary'
                  }`
                }
              >
                <Icon size={14} strokeWidth={1.5} />
                {label}
              </NavLink>
            ))}
          </div>

          {/* Right side: user + logout */}
          <div className="flex items-center gap-3 shrink-0">
            {user?.email && (
              <span className="hidden md:block text-xs font-sans text-ink-muted truncate max-w-[160px]">
                {user.email}
              </span>
            )}
            <button
              data-testid="logout-btn"
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm font-sans font-medium text-ink-muted hover:text-ink bg-transparent hover:bg-surface-secondary rounded-lg px-3 py-1.5 transition-colors"
            >
              <LogOut size={14} strokeWidth={1.5} />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </nav>

      {/* ── Page content ── */}
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
