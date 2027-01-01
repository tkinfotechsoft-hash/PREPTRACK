import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  BookOpen,
  CalendarClock,
  TrendingUp,
  ClipboardList,
  CalendarDays,
  RotateCcw,
  PieChart,
  Bell,
  Sun,
  Moon,
  LogOut,
  Settings,
  User,
  KeyRound,
  Search,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Target,
  FileText,
  Tags,
  BarChart3,
  WifiOff,
  Download,
  MoreHorizontal,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useOffline } from '../../contexts/OfflineContext';
import { useToast } from '../../contexts/ToastContext';
import { reportService } from '../../services/reportService';
import { productivityService } from '../../services/productivityService';
import { StudyAlarmMonitor } from '../common/StudyAlarmMonitor';
import { BackButton } from '../common/BackButton';
import './Layout.css';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Preparation',
    items: [
      { to: '/examinations', label: 'My Examinations', icon: GraduationCap },
      { to: '/syllabus', label: 'Syllabus', icon: BookOpen },
      { to: '/study-planner', label: 'Study Planner', icon: CalendarClock },
      { to: '/daily-progress', label: 'Daily Progress', icon: TrendingUp },
      { to: '/revisions', label: 'Revision', icon: RotateCcw },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    ],
  },
  {
    label: 'Tests',
    items: [
      { to: '/tests', label: 'Test Management', icon: ClipboardList },
      { to: '/test-types', label: 'Test Type Master', icon: Tags },
      { to: '/test-history', label: 'Test History', icon: BarChart3 },
    ],
  },
  {
    label: 'Productivity',
    items: [
      { to: '/goals', label: 'Goals & Targets', icon: Target },
      { to: '/notes', label: 'Notes', icon: FileText },
      { to: '/reports', label: 'Reports', icon: PieChart },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/user-management', label: 'User Management', icon: Users, superuserOnly: true },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { isOnline, pendingCount, syncNow } = useOffline();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Overview: true,
    Preparation: true,
    Tests: true,
    Productivity: true,
    System: true,
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ type: string; id: string; title: string; url: string }>>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  const closeAllDropdowns = () => {
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchOpen(false);
  };

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const loadNotifications = () => {
    productivityService
      .getNotifications()
      .then((list: any[]) => setNotifications(list))
      .catch(() => {});
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        try {
          setSearchResults(await reportService.globalSearch(searchQuery.trim()));
        } catch {
          setSearchResults([]);
        }
      } else {
        setSearchResults([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const activeGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.to === location.pathname));
    if (activeGroup) {
      setOpenGroups((prev) => ({ ...prev, [activeGroup.label]: true }));
    }
  }, [location.pathname]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const userName = profile?.full_name || profile?.username || 'Aspirant';
  const initials = userName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  return (
    <div className="erp-shell">
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}

      {/* Vertical Sidebar */}
      <aside className={`erp-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/" className="brand-link" onClick={() => setMobileOpen(false)} aria-label="PrepTrack ERP Home">
            <img src="/logo.png" alt="PrepTrack ERP" style={{ width: 38, height: 38, objectFit: 'contain', flexShrink: 0 }} />
          </Link>
          <button
            type="button"
            className="icon-btn desktop-collapse-btn"
            style={{ width: 28, height: 28 }}
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
          <button
            type="button"
            className="icon-btn mobile-menu-trigger"
            style={{ width: 28, height: 28 }}
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group, idx) => {
            const isOpen = collapsed || (openGroups[group.label] ?? true);
            return (
              <div key={group.label} className="sidebar-group">
                {!collapsed ? (
                  <button
                    type="button"
                    className="sidebar-group-label"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={isOpen}
                  >
                    <span>{group.label}</span>
                    {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                ) : (
                  idx > 0 && <div className="sidebar-divider" />
                )}
                {isOpen &&
                  group.items
                    .filter((item: any) => !item.superuserOnly || profile?.is_superuser)
                    .map((item) => {
                      const Icon = item.icon;
                      return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon size={16} style={{ flexShrink: 0 }} />
                        {!collapsed && <span>{item.label}</span>}
                      </NavLink>
                    );
                  })}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className={`erp-main ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <header className="top-navbar">
          <div className="navbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-trigger"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            <span className="hide-mobile text-muted" style={{ fontSize: 12.5, fontWeight: 500 }}>
              {todayLabel}
            </span>
          </div>

          <div className="navbar-right">
            {!isOnline && (
              <span className="badge badge-error" title="You are offline">
                <WifiOff size={12} /> Offline {pendingCount > 0 ? `(${pendingCount})` : ''}
              </span>
            )}
            {isOnline && pendingCount > 0 && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={syncNow}>
                Sync ({pendingCount})
              </button>
            )}
            {installPrompt && (
              <button type="button" className="icon-btn" onClick={handleInstall} data-tooltip="Install App" aria-label="Install App">
                <Download size={16} />
              </button>
            )}

            {/* Global Search */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn"
                data-tooltip="Search"
                aria-label="Global search"
                onClick={() => {
                  const next = !searchOpen;
                  closeAllDropdowns();
                  setSearchOpen(next);
                }}
              >
                <Search size={16} />
              </button>
              {searchOpen && (
                <div className="dropdown-menu" style={{ width: 290, padding: 10 }}>
                  <input
                    type="search"
                    autoFocus
                    className="form-control"
                    placeholder="Search examinations, topics, tests, notes..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchResults.length > 0 && (
                    <div style={{ marginTop: 8, maxHeight: 240, overflowY: 'auto' }}>
                      {searchResults.map((r) => (
                        <button
                          key={`${r.type}-${r.id}`}
                          type="button"
                          className="dropdown-item"
                          onClick={() => {
                            setSearchQuery('');
                            setSearchResults([]);
                            setSearchOpen(false);
                            navigate(r.url);
                          }}
                        >
                          <span className="badge badge-info">{r.type}</span>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="icon-btn"
                data-tooltip="Notifications"
                aria-label="Notifications"
                onClick={() => {
                  const next = !notifOpen;
                  closeAllDropdowns();
                  setNotifOpen(next);
                }}
              >
                <Bell size={16} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -4,
                      background: 'var(--danger)',
                      color: '#fff',
                      borderRadius: '999px',
                      fontSize: '10px',
                      padding: '1px 5px',
                      fontWeight: 700,
                    }}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="dropdown-menu" style={{ width: 290 }}>
                  <div className="flex-between" style={{ padding: '6px 10px', borderBottom: '1px solid var(--border-color)' }}>
                    <strong style={{ fontSize: 12.5 }}>Notifications</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ minHeight: 24, padding: '2px 8px', fontSize: 11 }}
                      onClick={async () => {
                        await productivityService.markAllNotificationsRead();
                        toast.success('All notifications marked as read.');
                        loadNotifications();
                      }}
                    >
                      Mark all read
                    </button>
                  </div>
                  <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div className="text-muted text-sm" style={{ padding: 12 }}>No notifications</div>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          className="dropdown-item"
                          style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}
                          onClick={async () => {
                            if (!n.is_read) await productivityService.markNotificationRead(n.id);
                            setNotifOpen(false);
                            loadNotifications();
                            if (n.link_url) navigate(n.link_url);
                          }}
                        >
                          <div style={{ fontWeight: n.is_read ? 500 : 700, fontSize: 12.5 }}>{n.title}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                  <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 4 }}>
                    <Link to="/notifications" className="dropdown-item" onClick={() => setNotifOpen(false)} style={{ justifyContent: 'center', color: 'var(--primary)' }}>
                      View all notifications
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              data-tooltip={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Profile Dropdown */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ padding: '4px 10px 4px 6px' }}
                onClick={() => {
                  const next = !profileOpen;
                  closeAllDropdowns();
                  setProfileOpen(next);
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    overflow: 'hidden',
                    background: 'var(--primary)',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {profile?.profile_image ? (
                    <img src={profile.profile_image} alt={userName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    initials
                  )}
                </span>
                <span className="hide-mobile" style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {userName}
                </span>
              </button>

              {profileOpen && (
                <div className="dropdown-menu">
                  <div style={{ padding: '6px 10px', borderBottom: '1px solid var(--border-color)', marginBottom: 4 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{userName}</div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>{profile?.email}</div>
                  </div>
                  <button type="button" className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
                    <User size={14} /> My Profile
                  </button>
                  <button type="button" className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
                    <Settings size={14} /> Settings
                  </button>
                  <button type="button" className="dropdown-item" onClick={() => { setProfileOpen(false); navigate('/settings'); }}>
                    <KeyRound size={14} /> Change Password
                  </button>
                  <button
                    type="button"
                    className="dropdown-item"
                    style={{ color: 'var(--danger)' }}
                    onClick={logout}
                  >
                    <LogOut size={14} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="main-container">
          {children}
          {location.pathname !== '/' && (
            <div className="flex-row mt-16" style={{ paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
              <BackButton
                fallbackTo={location.pathname.startsWith('/tests/') ? '/tests' : '/'}
                tooltip="Go Back"
              />
            </div>
          )}
        </main>
      </div>

      <StudyAlarmMonitor />

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Mobile bottom navigation">
        <NavLink to="/" end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <LayoutDashboard size={19} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/syllabus" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <BookOpen size={19} />
          <span>Syllabus</span>
        </NavLink>
        <NavLink to="/study-planner" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <CalendarClock size={19} />
          <span>Planner</span>
        </NavLink>
        <NavLink to="/tests" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <ClipboardList size={19} />
          <span>Tests</span>
        </NavLink>
        <button type="button" className="bottom-nav-item" onClick={() => setMobileOpen(true)}>
          <MoreHorizontal size={19} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
