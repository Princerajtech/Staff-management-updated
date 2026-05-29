import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import saApi from "@/lib/saApi";
import { Building2, Plus, KeyRound, Eye, RefreshCw, ExternalLink, Edit3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatApiError } from "@/lib/api";

function formatBytes(b) {
  if (!b) return "0 B";
  const u = ["B","KB","MB","GB","TB"];
  let i = 0; let n = b;
  while (n >= 1024 && i < u.length-1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

function statusBadge(s) {
  const map = { active: "bg-emerald-100 text-emerald-700", payment_due: "bg-amber-100 text-amber-700",
    suspended: "bg-red-100 text-red-700", storage_full: "bg-orange-100 text-orange-700",
    user_limit_exceeded: "bg-orange-100 text-orange-700" };
  return <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${map[s] || "bg-slate-100 text-slate-600"}`}>{(s||"active").replace(/_/g, " ").toUpperCase()}</span>;
}

export default function SAOrganizations() {
  const [orgs, setOrgs] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "", contact_email: "", contact_phone: "", address: "",
    admin_name: "Administrator", admin_password: "Admin@123",
    user_limit: 10, storage_limit_gb: 5, months: 1, plan_id: "", notes: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const [o, p] = await Promise.all([saApi.get("/super-admin/organizations"), saApi.get("/super-admin/plans")]);
      setOrgs(o.data); setPlans(p.data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...form, plan_id: form.plan_id || null };
      const { data } = await saApi.post("/super-admin/organizations", payload);
      toast.success(`Created — unique key: ${data.unique_key}`);
      setOpen(false); load();
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    }
  };

  const regenKey = async (oid) => {
    if (!window.confirm("Regenerate unique key? Staff will need the new key to log in.")) return;
    try {
      const { data } = await saApi.post(`/super-admin/organizations/${oid}/regenerate-key`);
      toast.success(`New key: ${data.unique_key}`);
      load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const editKey = async (org) => {
    const newKey = window.prompt(`Manually set new unique key for ${org.name}`, org.unique_key);
    if (!newKey || newKey.trim().toUpperCase() === org.unique_key) return;
    try {
      const { data } = await saApi.patch(`/super-admin/organizations/${org.id}`, { unique_key: newKey });
      toast.success(`Key updated to ${data.unique_key}`);
      load();
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  const nav = useNavigate();
  const openOrgDashboard = async (oid) => {
    try {
      const { data } = await saApi.post(`/super-admin/organizations/${oid}/impersonate`);
      // store the impersonation token & redirect
      localStorage.setItem("vault_token", data.access_token);
      localStorage.setItem("vault_impersonating", "1");
      toast.success(`Opening as ${data.admin_name}…`);
      window.location.href = "/app";
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  return (
    <div className="p-4 md:p-8 max-w-[1400px]" data-testid="sa-organizations">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Tenants</div>
          <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Organizations</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#1a3c5a] hover:bg-[#0e2236] text-white" data-testid="sa-org-create-btn">
              <Plus className="w-4 h-4 mr-2" /> New Organization
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Create Organization</DialogTitle></DialogHeader>
            <form onSubmit={create} className="grid grid-cols-2 gap-4 pt-2" data-testid="sa-org-create-form">
              <div><Label>Name *</Label><Input required value={form.name} onChange={e=>setForm({...form, name:e.target.value})} data-testid="f-name" /></div>
              <div><Label>Contact Email (becomes admin login) *</Label><Input type="email" required value={form.contact_email} onChange={e=>setForm({...form, contact_email:e.target.value})} data-testid="f-email" /></div>
              <div><Label>Contact Phone</Label><Input value={form.contact_phone} onChange={e=>setForm({...form, contact_phone:e.target.value})} /></div>
              <div><Label>Address</Label><Input value={form.address} onChange={e=>setForm({...form, address:e.target.value})} /></div>
              <div><Label>Admin Name</Label><Input value={form.admin_name} onChange={e=>setForm({...form, admin_name:e.target.value})} /></div>
              <div><Label>Admin Password *</Label><Input required value={form.admin_password} onChange={e=>setForm({...form, admin_password:e.target.value})} data-testid="f-password" /></div>
              <div><Label>User Limit</Label><Input type="number" value={form.user_limit} onChange={e=>setForm({...form, user_limit:parseInt(e.target.value||0)})} /></div>
              <div><Label>Storage Limit (GB)</Label><Input type="number" step="0.1" value={form.storage_limit_gb} onChange={e=>setForm({...form, storage_limit_gb:parseFloat(e.target.value||0)})} /></div>
              <div><Label>Months</Label><Input type="number" min="1" value={form.months} onChange={e=>setForm({...form, months:parseInt(e.target.value||1)})} /></div>
              <div>
                <Label>Plan</Label>
                <select className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" value={form.plan_id} onChange={e=>setForm({...form, plan_id:e.target.value})}>
                  <option value="">None</option>
                  {plans.map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="col-span-2"><Label>Notes</Label><Input value={form.notes} onChange={e=>setForm({...form, notes:e.target.value})} /></div>
              <div className="col-span-2 flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={()=>setOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-[#1a3c5a] text-white" data-testid="sa-org-create-submit">Create &amp; Generate Key</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="vault-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left">
            <tr>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase">Org</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase">Key</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase">Status</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase hidden md:table-cell">Users</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase hidden md:table-cell">Storage</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase hidden md:table-cell">Renew</th>
              <th className="px-4 py-3 text-[11px] tracking-wider uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading…</td></tr>}
            {!loading && orgs.length === 0 && <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No organizations yet.</td></tr>}
            {orgs.map(o => (
              <tr key={o.id} className="border-t border-slate-100" data-testid={`org-row-${o.unique_key}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-slate-400" />
                    <div>
                      <div className="font-semibold">{o.name}</div>
                      <div className="text-xs text-slate-400">{o.contact_email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded bg-slate-100">{o.unique_key}</span>
                    <button onClick={()=>editKey(o)} title="Edit key" className="text-slate-400 hover:text-[#1a3c5a]" data-testid={`org-edit-key-${o.unique_key}`}><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={()=>regenKey(o.id)} title="Regenerate" className="text-slate-400 hover:text-[#1a3c5a]" data-testid={`org-regen-${o.unique_key}`}><RefreshCw className="w-3.5 h-3.5" /></button>
                  </div>
                </td>
                <td className="px-4 py-3">{statusBadge(o.status)}</td>
                <td className="px-4 py-3 hidden md:table-cell">{o.current_user_count || 0} / {o.user_limit}</td>
                <td className="px-4 py-3 hidden md:table-cell">{formatBytes(o.current_storage_bytes)} / {o.storage_limit_gb} GB</td>
                <td className="px-4 py-3 text-xs text-slate-500 hidden md:table-cell">{o.subscription_end ? new Date(o.subscription_end).toLocaleDateString() : "—"}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/super-admin/organizations/${o.id}`} className="inline-flex items-center gap-1 text-[#1a3c5a] font-semibold text-xs hover:underline" data-testid={`org-view-${o.unique_key}`}>
                      <Eye className="w-3.5 h-3.5" /> Manage
                    </Link>
                    <button onClick={()=>openOrgDashboard(o.id)} className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs hover:underline" data-testid={`org-open-${o.unique_key}`}>
                      <ExternalLink className="w-3.5 h-3.5" /> Open
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
