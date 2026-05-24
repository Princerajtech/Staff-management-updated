import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth, hasPerm } from "@/context/AuthContext";
import { useBranding, logoUrl } from "@/context/BrandingContext";
import api from "@/lib/api";
import { ShieldCheck, LayoutDashboard, UserPlus, Users, UserCheck, UserX, Archive, Trash2, KeySquare, LogOut, BadgeCheck, FileSymlink, History, SlidersHorizontal, Settings as SettingsIcon, AlertTriangle, Calendar, CreditCard, MapPin, Menu, X, Building2, FileSpreadsheet } from "lucide-react";

const allItems = [
  { to: "/app", end: true, label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard", perm: null },
  { to: "/app/attendance", label: "Mark Attendance", icon: Calendar, testid: "nav-attendance", perm: "can_mark_attendance" },
  { to: "/app/add-staff", label: "Add Staff", icon: UserPlus, testid: "nav-add-staff", perm: "can_add_staff" },
  { to: "/app/records", label: "Staff Records", icon: Users, testid: "nav-records", perm: "can_view_records" },
  { to: "/app/records/active", label: "Active Staff", icon: UserCheck, testid: "nav-active", perm: "can_view_records" },
  { to: "/app/records/inactive", label: "Inactive Staff", icon: UserX, testid: "nav-inactive", perm: "can_view_records" },
  { to: "/app/pending-docs", label: "Pending Docs", icon: AlertTriangle, testid: "nav-pending", perm: "can_view_records" },
  { to: "/app/issued-docs", label: "Issued Docs", icon: FileSymlink, testid: "nav-issued", perm: "can_issue_docs" },
  { to: "/app/backup", label: "Data Backup", icon: Archive, testid: "nav-backup", perm: "can_backup" },
  { to: "/app/recycle-bin", label: "Recycle Bin", icon: Trash2, testid: "nav-recycle", perm: "can_restore" },
  { to: "/app/branches", label: "Branches", icon: Building2, testid: "nav-branches", perm: null, adminOnly: true },
  { to: "/app/attendance-admin", label: "Attendance Admin", icon: MapPin, testid: "nav-attendance-admin", perm: "can_manage_attendance", adminOnly: true },
  { to: "/app/attendance-report", label: "Attendance Report", icon: FileSpreadsheet, testid: "nav-attendance-report", perm: "can_manage_attendance", adminOnly: true },
  { to: "/app/users", label: "User Control", icon: KeySquare, testid: "nav-users", perm: "can_manage_users", adminOnly: true },
  { to: "/app/activity", label: "Activity History", icon: History, testid: "nav-activity", perm: "can_view_activity", adminOnly: true },
  { to: "/app/form-builder", label: "Form Builder", icon: SlidersHorizontal, testid: "nav-form-builder", perm: null, adminOnly: true },
  { to: "/app/subscription", label: "Subscription", icon: CreditCard, testid: "nav-subscription", perm: null, adminOnly: true },
  { to: "/app/settings", label: "Control Panel", icon: SettingsIcon, testid: "nav-settings", perm: null, adminOnly: true },
];

function SubscriptionBanner({ user }) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    api.get("/my-org").then(r => setInfo(r.data)).catch(() => {});
  }, []);
  if (!info) return null;
  const o = info.org;
  const status = o.status;
  const storagePct = (info.usage?.storage_bytes || 0) / (info.storage_limit_bytes || 1) * 100;
  const userPct = (info.usage?.user_count || 0) / (info.user_limit || 1) * 100;
  let warn = null;
  if (status === "suspended") warn = { text: "Organization suspended. Contact PR TECH SRIJAN.", color: "red" };
  else if (status === "payment_due") warn = { text: "Subscription expired. Renew to continue.", color: "amber" };
  else if (status === "storage_full") warn = { text: "Storage limit reached. Upgrade to upload more.", color: "orange" };
  else if (status === "user_limit_exceeded") warn = { text: "User limit exceeded.", color: "orange" };
  else if (storagePct > 90) warn = { text: `Storage almost full (${storagePct.toFixed(0)}%).`, color: "amber" };
  else if (userPct >= 100) warn = { text: "User slots full. Add more by upgrading.", color: "amber" };
  if (!warn) return null;
  const colorMap = {
    red: "bg-red-100 text-red-800 border-red-300",
    amber: "bg-amber-100 text-amber-800 border-amber-300",
    orange: "bg-orange-100 text-orange-800 border-orange-300",
  };
  return (
    <div className={`px-3 md:px-5 py-2 text-xs md:text-sm border-b ${colorMap[warn.color]}`} data-testid="sub-banner">
      <div className="flex items-center justify-between gap-3 max-w-[1400px] mx-auto">
        <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{warn.text}</span></div>
        {user?.role === "admin" && (
          <Link to="/app/subscription" className="font-semibold underline whitespace-nowrap">Manage</Link>
        )}
      </div>
    </div>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const { brand } = useBranding();
  const nav = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const logo = logoUrl(brand.school_logo_file_id);
  const items = allItems.filter((it) => {
    if (it.adminOnly) return user?.role === "admin";
    if (!it.perm) return true;
    return hasPerm(user, it.perm);
  });

  const SidebarBody = (
    <>
      <div className="p-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 backdrop-blur flex items-center justify-center overflow-hidden">
            {logo ? <img src={logo} alt="logo" className="w-full h-full object-contain p-1" data-testid="sidebar-logo" />
              : <ShieldCheck className="w-6 h-6 text-amber-300" />}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] tracking-[0.25em] uppercase text-amber-200/80 truncate">{brand.school_name || user?.org_name || "Organization"}</div>
            <div className="font-display font-extrabold text-lg leading-tight truncate" data-testid="sidebar-school-name">{brand.school_tagline || "Digital Vault"}</div>
          </div>
        </div>
        {user?.org_key && (
          <div className="mt-3 text-[10px] tracking-[0.25em] uppercase text-amber-200/70 font-mono">KEY: {user.org_key}</div>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-3 mt-3 mb-2 text-[10px] tracking-[0.3em] uppercase text-white/40">Workspace</div>
        {items.map(({ to, end, label, icon: Icon, testid }) => (
          <NavLink key={to} to={to} end={end}
                   onClick={() => setDrawerOpen(false)}
                   className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
                   data-testid={testid}>
            <Icon className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
            <BadgeCheck className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{user?.name}</div>
            <div className="text-[11px] text-white/50 truncate uppercase tracking-wider">{user?.role}</div>
          </div>
        </div>
        <button onClick={async () => { await logout(); nav("/login"); }}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm transition"
                data-testid="logout-btn">
          <LogOut className="w-4 h-4" /> Logout
        </button>
        <div className="mt-3 text-[9px] text-white/35 text-center tracking-[0.25em]">PR TECH SRIJAN</div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      {/* Mobile top bar */}
      <header className="md:hidden sticky top-0 z-40 bg-[#1a3c5a] text-white flex items-center justify-between px-4 py-3 shadow"
              data-testid="mobile-topbar">
        <button onClick={() => setDrawerOpen(true)} aria-label="Open menu" data-testid="mobile-menu-btn">
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          {logo ? <img src={logo} alt="logo" className="w-7 h-7 rounded object-contain bg-white/10 p-0.5" />
            : <ShieldCheck className="w-5 h-5 text-amber-300" />}
          <div className="truncate font-display font-bold text-sm">{brand.school_name || user?.org_name || "Vault"}</div>
        </div>
        <div className="text-[10px] uppercase tracking-widest text-amber-200/80 font-mono">{user?.org_key || ""}</div>
      </header>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-[260px] text-white flex-col z-30"
             style={{ background: "linear-gradient(180deg, #1a3c5a 0%, #0e2236 100%)" }}
             data-testid="sidebar">
        {SidebarBody}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex" data-testid="mobile-drawer">
          <div className="w-[260px] h-full text-white flex flex-col" style={{ background: "linear-gradient(180deg, #1a3c5a 0%, #0e2236 100%)" }}>
            <div className="flex justify-end p-3">
              <button onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="p-1 rounded hover:bg-white/10" data-testid="mobile-close-btn">
                <X className="w-5 h-5" />
              </button>
            </div>
            {SidebarBody}
          </div>
          <div className="flex-1 bg-black/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      <main className="md:ml-[260px] min-h-screen overflow-x-hidden">
        <SubscriptionBanner user={user} />
        <Outlet />
      </main>
    </div>
  );
}
