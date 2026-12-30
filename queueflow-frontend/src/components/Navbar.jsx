import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Activity, LogOut, Menu, ShieldCheck, Stethoscope, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import ProfileModal from './ProfileModal';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition lg:px-3 ${
      isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">QueueFlow</span>
            <span className="hidden text-xs text-slate-500 xl:block">Live Queue &amp; Appointments</span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            Explore Centres
          </NavLink>

          {isAuthenticated && user?.role === 'CUSTOMER' && (
            <NavLink to="/customer" className={navLinkClass}>
              My Appointments
            </NavLink>
          )}

          {isAuthenticated && user?.role === 'PROVIDER' && (
            <NavLink to="/provider" className={navLinkClass}>
              Provider Dashboard
            </NavLink>
          )}

          {isAuthenticated && user?.role === 'ADMIN' && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Console
            </NavLink>
          )}
        </nav>

        {/* Right Actions */}
        <div className="hidden shrink-0 items-center gap-2 md:flex lg:gap-2.5">
          {isAuthenticated ? (
            <>
              <NotificationBell />
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                title="Open profile settings"
                className="flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs transition hover:border-blue-300 hover:bg-blue-50"
              >
                {user.role === 'ADMIN' ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-purple-600" />
                ) : user.role === 'PROVIDER' ? (
                  <Stethoscope className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <User className="h-4 w-4 shrink-0 text-blue-600" />
                )}
                <span className="max-w-[140px] truncate font-semibold text-slate-800">{user.fullName}</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 ring-1 ring-slate-200">
                  {user.role}
                </span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          {isAuthenticated && <NotificationBell />}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Explore Centres
            </NavLink>

            {isAuthenticated && user?.role === 'CUSTOMER' && (
              <NavLink to="/customer" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                My Appointments
              </NavLink>
            )}

            {isAuthenticated && user?.role === 'PROVIDER' && (
              <NavLink to="/provider" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Provider Dashboard
              </NavLink>
            )}

            {isAuthenticated && user?.role === 'ADMIN' && (
              <NavLink to="/admin" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Admin Console
              </NavLink>
            )}

            <div className="mt-2 border-t border-slate-100 pt-2">
              {isAuthenticated ? (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setProfileOpen(true);
                    }}
                    className="rounded-lg px-2 py-1 text-left text-xs transition hover:bg-slate-100"
                  >
                    <p className="font-semibold text-slate-800">{user.fullName}</p>
                    <p className="text-slate-500">{user.role} · Profile Settings</p>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg border border-slate-200 py-2 text-center text-sm font-medium text-slate-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-lg bg-blue-600 py-2 text-center text-sm font-semibold text-white"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </header>
  );
}
