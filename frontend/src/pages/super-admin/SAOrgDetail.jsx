import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import saApi, { SA_API } from "@/lib/saApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Building2, KeyRound, Download, Calendar, Users, Database, Save, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

function formatBytes(b) {
  if (!b) return "0 B";
  const u = ["B","KB","MB","GB","TB"]; let i = 0; let n = b;
  while (n >= 1024 && i < u.length-1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

export default function SAOrgDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [extend, setExtend] = useState({ months: 1, user_limit: "", storage_limit_gb: "", plan_id: "", notes: "", payment_method: "manual" });
  const [activity, setActivity] = useState([]);

  const load = async () => {
    const [d, p, a] = await Promise.all([
      saApi.get(`/super-admin/organizations/${id}`),
      saApi.get(`/super-admin/plans`),
      saApi.get(`/super-admin/organizations/${id}/activity?limit=100`),
    ]);
    setData(d.data); setPlans(p.data); setActivity(a.data);
  };
  useEffect(() => { load(); }, [id]);

  const saveOrg = async () => {
    const o = data.org;
    try {
      await saApi.patch(`/super-admin/organizations/${id}`, {
        name: o.name, contact_email: o.contact_email, contact_phone: o.contact_phone, address: o.address,
        user_limit: o.user_limit, storage_limit_gb: o.storage_limit_gb, status: o.status, plan_id: o.plan_id, notes: o.notes,
      });
      toast.success("Updated");
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const doExtend = async () => {
    try {
      await saApi.post(`/super-admin/organizations/${id}/extend`, {
        months: parseInt(extend.months||1),
        user_limit: extend.user_limit ? parseInt(extend.user_limit) : null,
        storage_limit_gb: extend.storage_limit_gb ? parseFloat(extend.storage_limit_gb) : null,
        plan_id: extend.plan_id || null,
        notes: extend.notes,
        payment_method: extend.payment_method,
      });
      toast.success("Subscription extended");
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const regenKey = async () => {
    if (!window.confirm("Regenerate unique key?")) return;
    const { data } = await saApi.post(`/super-admin/organizations/${id}/regenerate-key`);
    toast.success(`New key: ${data.unique_key}`);
    load();
  };

  const downloadBackup = () => {
    const t = localStorage.getItem("sa_token") || "";
    const url = `${SA_API}/super-admin/organizations/${id}/backup`;
    fetch(url, { headers: { Authorization: `Bearer ${t}` } })
      .then(r => r.blob()).then(b => {
        const a = document.createElement("a"); a.href = URL.createObjectURL(b);
        a.download = `backup_${data?.org?.name || id}.zip`; a.click();
      });
  };

  if (!data) return <div className="p-8 text-slate-400">Loading…</div>;
  const o = data.org;

  return (
    <div className="p-8 max-w-[1400px]" data-testid="sa-org-detail">
      <Link to="/super-admin/organizations" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700"><ArrowLeft className="w-4 h-4" /> All Organizations</Link>
      <div className="flex flex-wrap items-end justify-between gap-3 mt-3">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">{o.unique_key}</div>
          <h1 className="font-display text-4xl font-black text-[#0f172a] mt-1">{o.name}</h1>
          <div className="text-sm text-slate-500">{o.contact_email} · {o.contact_phone}</div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={regenKey}><RefreshCw className="w-4 h-4 mr-2" /> Regen Key</Button>
          <Button variant="outline" onClick={downloadBackup} data-testid="sa-org-backup"><Download className="w-4 h-4 mr-2" /> Backup ZIP</Button>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5 mt-7">
        <div className="vault-card p-5"><div className="flex items-center gap-2 text-xs text-slate-500"><Users className="w-4 h-4" /> USERS</div><div className="font-display text-3xl font-black mt-1">{o.current_user_count || 0} / {o.user_limit}</div></div>
        <div className="vault-card p-5"><div className="flex items-center gap-2 text-xs text-slate-500"><Database className="w-4 h-4" /> STORAGE</div><div className="font-display text-3xl font-black mt-1">{formatBytes(o.current_storage_bytes)} / {o.storage_limit_gb} GB</div></div>
        <div className="vault-card p-5"><div className="flex items-center gap-2 text-xs text-slate-500"><Calendar className="w-4 h-4" /> RENEW</div><div className="font-display text-xl font-bold mt-1">{o.subscription_end ? new Date(o.subscription_end).toLocaleDateString() : "—"}</div></div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mt-7">
        <div className="vault-card p-6">
          <h3 className="font-display font-bold text-lg mb-4">Organization Settings</h3>
          <div className="space-y-3">
            <div><Label>Name</Label><Input value={o.name||""} onChange={e=>setData({...data, org:{...o, name:e.target.value}})} /></div>
            <div><Label>Contact Email</Label><Input value={o.contact_email||""} onChange={e=>setData({...data, org:{...o, contact_email:e.target.value}})} /></div>
            <div><Label>Phone</Label><Input value={o.contact_phone||""} onChange={e=>setData({...data, org:{...o, contact_phone:e.target.value}})} /></div>
            <div><Label>Address</Label><Input value={o.address||""} onChange={e=>setData({...data, org:{...o, address:e.target.value}})} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>User Limit</Label><Input type="number" value={o.user_limit||0} onChange={e=>setData({...data, org:{...o, user_limit:parseInt(e.target.value||0)}})} /></div>
              <div><Label>Storage Limit (GB)</Label><Input type="number" step="0.1" value={o.storage_limit_gb||0} onChange={e=>setData({...data, org:{...o, storage_limit_gb:parseFloat(e.target.value||0)}})} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Status</Label>
                <select className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" value={o.status||"active"} onChange={e=>setData({...data, org:{...o, status:e.target.value}})}>
                  {["active","payment_due","suspended","storage_full","user_limit_exceeded"].map(s=> <option key={s}>{s}</option>)}
                </select>
              </div>
              <div><Label>Plan</Label>
                <select className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" value={o.plan_id||""} onChange={e=>setData({...data, org:{...o, plan_id:e.target.value||null}})}>
                  <option value="">None</option>
                  {plans.map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <div><Label>Notes</Label><Input value={o.notes||""} onChange={e=>setData({...data, org:{...o, notes:e.target.value}})} /></div>
            <Button onClick={saveOrg} className="bg-[#1a3c5a] text-white" data-testid="sa-org-save"><Save className="w-4 h-4 mr-2" /> Save</Button>
          </div>
        </div>

        <div className="vault-card p-6">
          <h3 className="font-display font-bold text-lg mb-4">Extend / Renew Subscription</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Months</Label><Input type="number" min="1" value={extend.months} onChange={e=>setExtend({...extend, months:e.target.value})} /></div>
              <div><Label>Plan (optional)</Label>
                <select className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" value={extend.plan_id} onChange={e=>setExtend({...extend, plan_id:e.target.value})}>
                  <option value="">Keep current</option>
                  {plans.map(p=> <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>New User Limit</Label><Input placeholder="keep" value={extend.user_limit} onChange={e=>setExtend({...extend, user_limit:e.target.value})} /></div>
              <div><Label>New Storage (GB)</Label><Input placeholder="keep" value={extend.storage_limit_gb} onChange={e=>setExtend({...extend, storage_limit_gb:e.target.value})} /></div>
            </div>
            <div><Label>Payment Method</Label>
              <select className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" value={extend.payment_method} onChange={e=>setExtend({...extend, payment_method:e.target.value})}>
                <option value="manual">Manual</option>
                <option value="razorpay">Razorpay</option>
                <option value="payu">PayU</option>
              </select>
            </div>
            <div><Label>Notes</Label><Input value={extend.notes} onChange={e=>setExtend({...extend, notes:e.target.value})} /></div>
            <Button onClick={doExtend} className="bg-emerald-600 hover:bg-emerald-700 text-white" data-testid="sa-org-extend">Extend Subscription</Button>
          </div>
        </div>
      </div>

      <div className="vault-card p-6 mt-7">
        <h3 className="font-display font-bold text-lg mb-4">Org Users</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider">
              <tr><th className="px-3 py-2">Name</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Role</th></tr>
            </thead>
            <tbody>
              {(data.users || []).map(u => (
                <tr key={u.id} className="border-t border-slate-100"><td className="px-3 py-2">{u.name}</td><td className="px-3 py-2">{u.email}</td><td className="px-3 py-2 capitalize">{u.role}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="vault-card p-6 mt-7">
        <h3 className="font-display font-bold text-lg mb-4">Recent Activity</h3>
        <div className="max-h-[400px] overflow-y-auto text-sm">
          {activity.length === 0 && <div className="text-slate-400 text-center py-6">No activity yet.</div>}
          {activity.map(a => (
            <div key={a.id} className="py-2 border-b border-slate-50 flex justify-between">
              <div><span className="font-semibold">{a.action}</span> <span className="text-slate-500">{a.details}</span></div>
              <div className="text-xs text-slate-400">{a.user_name} · {new Date(a.at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
