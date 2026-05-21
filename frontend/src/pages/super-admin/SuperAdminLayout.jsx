import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useSuperAdmin } from "@/context/SuperAdminContext";
import { Crown, LayoutDashboard, Building2, Tag, CreditCard, Activity, LogOut, ShieldCheck } from "lucide-react";

export default function SuperAdminLayout() {
  const { sa, logout } = useSuperAdmin();
  const nav = useNavigate();
  const items = [
    { to: "/super-admin", end: true, label: "Dashboard", icon: LayoutDashboard, testid: "sa-nav-dashboard" },
    { to: "/super-admin/organizations", label: "Organizations", icon: Building2, testid: "sa-nav-orgs" },
    { to: "/super-admin/plans", label: "Plans", icon: Tag, testid: "sa-nav-plans" },
    { to: "/super-admin/payment-config", label: "Payment Config", icon: CreditCard, testid: "sa-nav-payment" },
    { to: "/super-admin/activity", label: "Global Activity", icon: Activity, testid: "sa-nav-activity" },
  ];
  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <aside className="fixed left-0 top-0 h-screen w-[260px] text-white flex flex-col z-30"
             style={{ background: "linear-gradient(180deg, #0e2236 0%, #1a3c5a 100%)" }} data-testid="sa-sidebar">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
              <Crown className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] tracking-[0.3em] uppercase text-amber-200/80">SUPER ADMIN</div>
              <div className="font-display font-extrabold text-lg leading-tight">PR TECH SRIJAN</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="px-3 mt-3 mb-2 text-[10px] tracking-[0.3em] uppercase text-white/40">Control Center</div>
          {items.map(({ to, end, label, icon: Icon, testid }) => (
            <NavLink key={to} to={to} end={end}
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
              <ShieldCheck className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{sa?.name || "Owner"}</div>
              <div className="text-[11px] text-white/50 truncate uppercase tracking-wider">Super Admin</div>
            </div>
          </div>
          <button onClick={async ()=>{ await logout(); nav("/super-admin/login"); }} className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm transition" data-testid="sa-logout">
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>
      <main className="ml-[260px] min-h-screen overflow-x-hidden"><Outlet /></main>
    </div>
  );
}
