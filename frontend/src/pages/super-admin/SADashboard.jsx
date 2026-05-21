import { useEffect, useState } from "react";
import saApi from "@/lib/saApi";
import { Building2, Users, Database, CreditCard, AlertTriangle, TrendingUp } from "lucide-react";

const Stat = ({ icon: Icon, label, value, accent }) => (
  <div className="vault-card stat-card p-6">
    <div className="flex items-start justify-between">
      <div>
        <div className="text-[11px] tracking-[0.25em] uppercase text-slate-500 font-semibold">{label}</div>
        <div className="font-display text-4xl font-black text-[#0f172a] mt-3">{value ?? "—"}</div>
      </div>
      <div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: accent.bg, color: accent.fg }}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  </div>
);

function formatBytes(b) {
  if (!b) return "0 B";
  const u = ["B","KB","MB","GB","TB"];
  let i = 0; let n = b;
  while (n >= 1024 && i < u.length-1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

export default function SADashboard() {
  const [stats, setStats] = useState(null);
  useEffect(() => { saApi.get("/super-admin/stats").then(r=>setStats(r.data)).catch(()=>{}); }, []);
  const o = stats?.organizations || {};
  return (
    <div className="p-8 max-w-[1400px]" data-testid="sa-dashboard">
      <div className="mb-8">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Owner Console</div>
        <h1 className="font-display text-4xl md:text-5xl font-black text-[#0f172a] mt-2">Dashboard</h1>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <Stat icon={Building2} label="Total Orgs" value={o.total} accent={{bg:"#eff6ff", fg:"#1a3c5a"}} />
        <Stat icon={TrendingUp} label="Active" value={o.active} accent={{bg:"#ecfdf5", fg:"#047857"}} />
        <Stat icon={AlertTriangle} label="Payment Due" value={o.payment_due} accent={{bg:"#fef3c7", fg:"#b45309"}} />
        <Stat icon={AlertTriangle} label="Suspended" value={o.suspended} accent={{bg:"#fee2e2", fg:"#991b1b"}} />
        <Stat icon={Users} label="Total Users" value={stats?.users} accent={{bg:"#eef2ff", fg:"#4338ca"}} />
        <Stat icon={Users} label="Total Staff" value={stats?.staff} accent={{bg:"#fce7f3", fg:"#be185d"}} />
        <Stat icon={Database} label="Storage Used" value={formatBytes(stats?.storage_bytes)} accent={{bg:"#ecfeff", fg:"#0e7490"}} />
        <Stat icon={CreditCard} label="Total Payments" value={stats?.payments} accent={{bg:"#fef3c7", fg:"#b45309"}} />
      </div>
    </div>
  );
}
