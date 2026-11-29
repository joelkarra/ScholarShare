import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Search,
  BookOpen,
  Upload,
  Users,
  MessageSquare,
  FolderKanban,
  Award,
  Compass,
  MessagesSquare,
  Bell,
  Settings,
  Shield,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';

export function PublicHeader() {
  const { user } = useAuth();
  const dashboardPath =
    user?.role === 'admin'
      ? '/dashboard/admin'
      : user?.role === 'scholar'
      ? '/dashboard/scholar'
      : '/dashboard/student';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
        <Link
          to="/"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ScholarShare
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <Link to="/find-scholars" className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
            Find Mentors
          </Link>
          <Link to="/resources" className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
            Resources
          </Link>
          <Link to="/explore" className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
            Topic Explorer
          </Link>
          <Link to="/publish" className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
            Publish Guide
          </Link>
          <Link to="/forum" className="hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0">
            Forum
          </Link>
        </nav>

        <div className="shrink-0">
          {user ? (
            <Link
              to={dashboardPath}
              className="inline-flex items-center rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-display text-base font-bold text-slate-900">ScholarShare</span>
          <p className="mt-1 text-xs text-slate-500">
            Share Knowledge. Connect with Scholars. Collaborate. Research. Publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
          <Link to="/find-scholars" className="hover:text-slate-900">Find Mentors</Link>
          <Link to="/resources" className="hover:text-slate-900">Resource Library</Link>
          <Link to="/publish" className="hover:text-slate-900">Publication Ethics</Link>
          <Link to="/register" className="hover:text-slate-900">Create Account</Link>
        </div>
      </div>
    </footer>
  );
}

interface AppShellProps {
  breadcrumb: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ breadcrumb, action, children }: AppShellProps) {
  const { user, unreadCount, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardHref =
    user?.role === 'admin'
      ? '/dashboard/admin'
      : user?.role === 'scholar'
      ? '/dashboard/scholar'
      : '/dashboard/student';

  const navGroups = [
    {
      label: 'Research Core',
      items: [
        { to: dashboardHref, label: 'Dashboard', icon: LayoutDashboard },
        { to: '/find-scholars', label: 'Find Mentors', icon: Search },
        { to: '/resources', label: 'Resource Library', icon: BookOpen },
        { to: '/resources/upload', label: 'Upload Resource', icon: Upload },
        { to: '/workspace', label: 'Research Workspace', icon: FolderKanban },
      ],
    },
    {
      label: 'Discovery & Publishing',
      items: [
        { to: '/explore', label: 'Topic Explorer', icon: Compass },
        { to: '/publish', label: 'Publish Your Research', icon: Award },
        { to: '/forum', label: 'Research Gap Forum', icon: MessagesSquare },
      ],
    },
    {
      label: 'Network & Account',
      items: [
        { to: '/connections', label: 'Connections', icon: Users },
        { to: '/messages', label: 'Messages', icon: MessageSquare },
        { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
        { to: '/profile', label: 'My Profile', icon: UserCircle },
        { to: '/settings', label: 'Settings', icon: Settings },
        ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin Console', icon: Shield }] : []),
      ],
    },
  ];

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-white">
      <div className="overflow-y-auto px-4 py-5">
        <Link to="/" className="flex items-center px-2 font-display text-lg font-bold tracking-tight text-slate-900">
          ScholarShare
        </Link>

        <div className="mt-6 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-2 text-xs font-medium text-slate-400">{group.label}</div>
              <nav className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    location.pathname === item.to ||
                    (item.to !== '/' && item.to !== '/resources' && location.pathname.startsWith(item.to + '/'));
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-indigo-50 text-indigo-900'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {'badge' in item && Number(item.badge) > 0 && (
                        <span className="ml-2 font-mono text-xs font-semibold tabular-nums text-indigo-700">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      {user && (
        <div className="border-t border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <Avatar src={user.avatar_url} name={user.full_name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">{user.full_name}</p>
              <p className="truncate text-xs capitalize text-slate-500">{user.role}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-full h-full z-10">{sidebarContent}</div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="relative z-10 m-3 h-9 w-9 rounded-full bg-white text-slate-700 flex items-center justify-center shadow-md"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 py-3.5 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium text-slate-600 truncate">{breadcrumb}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user && (
              <Link
                to="/notifications"
                className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-900 px-1 text-[10px] font-mono font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            )}
            {action}
          </div>
        </header>

        <main className="flex-1 px-6 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
