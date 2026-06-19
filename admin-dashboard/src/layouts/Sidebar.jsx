import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  MonitorSmartphone,
  ScrollText,
  AlertTriangle,
  FileBarChart2,
  Video,
  Camera,
  Settings,
  ShieldCheck,
  ShieldAlert,
  ScanFace,
  Brain,
  LineChart,
  Lightbulb,
  Activity,
  BookOpenCheck,
  History,
} from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext.jsx';

const groups = [
  {
    title: 'Monitoring',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/requests', label: 'Student Requests', icon: UserPlus, badge: 'requests' },
      { to: '/active', label: 'Active Students', icon: Users },
      { to: '/monitoring', label: 'Live Monitoring', icon: MonitorSmartphone },
      { to: '/face-monitoring', label: 'Face Monitoring', icon: ScanFace },
      { to: '/ai-monitoring', label: 'AI Monitoring', icon: Brain },
      { to: '/violations', label: 'Violations', icon: ShieldAlert, badge: 'violations' },
      { to: '/screenshots', label: 'Screenshots', icon: Camera },
      { to: '/logs', label: 'Activity Logs', icon: ScrollText },
      { to: '/warnings', label: 'Warnings', icon: AlertTriangle, badge: 'warnings' },
    ],
  },
  {
    title: 'Management',
    items: [
      { to: '/analytics', label: 'Analytics', icon: LineChart },
      { to: '/insights', label: 'Insights', icon: Lightbulb },
      { to: '/system-health', label: 'System Health', icon: Activity },
      { to: '/exams', label: 'Exam Management', icon: BookOpenCheck },
      { to: '/reports', label: 'Reports', icon: FileBarChart2 },
      { to: '/recordings', label: 'Recordings', icon: Video },
      { to: '/audit-logs', label: 'Audit Logs', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function Sidebar({ open, onClose }) {
  const { requests, stats } = useRealtime();

  const badgeValue = (key) => {
    if (key === 'requests') return requests.length;
    if (key === 'warnings') return stats.warningEvents;
    if (key === 'violations') return stats.totalViolations;
    return 0;
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed z-40 flex h-full w-72 flex-col border-r border-white/10 bg-ink-850/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-3 px-6 py-6">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-glow">
            <ShieldCheck className="text-white" size={24} />
          </div>
          <div>
            <p className="text-base font-extrabold leading-tight text-white">ProctorAI</p>
            <p className="text-[11px] uppercase tracking-widest text-brand-300">Control Center</p>
          </div>
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
                {group.title}
              </p>
              {group.items.map((item) => {
                const count = item.badge ? badgeValue(item.badge) : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
                  >
                    <item.icon size={18} />
                    <span className="flex-1">{item.label}</span>
                    {count > 0 && (
                      <span className="badge bg-rose-500/20 text-rose-300 border border-rose-500/30">
                        {count}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-6 py-4">
          <p className="text-[11px] text-slate-500">
            AI-Assisted Secure Online Proctoring System
          </p>
          <p className="text-[11px] text-slate-600">v1.0.0 · Final Year Project</p>
        </div>
      </aside>
    </>
  );
}
