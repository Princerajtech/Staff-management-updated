import { useEffect, useState } from "react";
import saApi from "@/lib/saApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Trash2, Save, Tag, Star } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

const empty = { name:"", description:"", monthly_base_price:999, included_users:10, included_storage_gb:5, per_extra_user_price:50, per_extra_gb_price:10, is_active:true, is_featured:false, sort_order:0 };

export default function SAPlans() {
  const [plans, setPlans] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = async () => { const { data } = await saApi.get("/super-admin/plans"); setPlans(data); };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try {
      if (editing.id) await saApi.patch(`/super-admin/plans/${editing.id}`, editing);
      else await saApi.post("/super-admin/plans", editing);
      toast.success("Saved"); setEditing(null); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  const del = async (id) => {
    if (!window.confirm("Delete this plan?")) return;
    await saApi.delete(`/super-admin/plans/${id}`); toast.success("Deleted"); load();
  };

  return (
    <div className="p-8 max-w-[1400px]" data-testid="sa-plans">
      <div className="flex items-end justify-between mb-7">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Pricing</div>
          <h1 className="font-display text-4xl font-black mt-2">Subscription Plans</h1>
        </div>
        <Button onClick={()=>setEditing({...empty, sort_order: plans.length+1})} className="bg-[#1a3c5a] text-white" data-testid="sa-plan-new"><Plus className="w-4 h-4 mr-2" /> New Plan</Button>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {plans.map(p => (
          <div key={p.id} className={`vault-card p-6 ${p.is_featured ? "ring-2 ring-amber-400" : ""}`} data-testid={`sa-plan-${p.name}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#1a3c5a]" />
                  <div className="font-display font-bold text-xl">{p.name}</div>
                  {p.is_featured && <Star className="w-4 h-4 text-amber-500" />}
                </div>
                <div className="text-xs text-slate-500">{p.description}</div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${p.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{p.is_active ? "ACTIVE" : "INACTIVE"}</span>
            </div>
            <div className="mt-4 text-3xl font-display font-black text-[#0f172a]">₹{p.monthly_base_price}<span className="text-sm text-slate-500"> / mo</span></div>
            <ul className="mt-3 text-sm text-slate-600 space-y-1">
              <li>{p.included_users} users + ₹{p.per_extra_user_price}/extra</li>
              <li>{p.included_storage_gb} GB + ₹{p.per_extra_gb_price}/extra GB</li>
            </ul>
            <div className="flex gap-2 mt-5">
              <Button variant="outline" onClick={()=>setEditing(p)} data-testid={`sa-plan-edit-${p.name}`}>Edit</Button>
              <Button variant="outline" onClick={()=>del(p.id)} className="text-red-600"><Trash2 className="w-4 h-4" /></Button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={()=>setEditing(null)}>
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full" onClick={e=>e.stopPropagation()}>
            <h3 className="font-display font-bold text-xl mb-4">{editing.id ? "Edit Plan" : "New Plan"}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label>Name</Label><Input value={editing.name} onChange={e=>setEditing({...editing, name:e.target.value})} /></div>
              <div className="col-span-2"><Label>Description</Label><Input value={editing.description||""} onChange={e=>setEditing({...editing, description:e.target.value})} /></div>
              <div><Label>Monthly Base Price (₹)</Label><Input type="number" value={editing.monthly_base_price} onChange={e=>setEditing({...editing, monthly_base_price:parseFloat(e.target.value||0)})} /></div>
              <div><Label>Sort Order</Label><Input type="number" value={editing.sort_order||0} onChange={e=>setEditing({...editing, sort_order:parseInt(e.target.value||0)})} /></div>
              <div><Label>Included Users</Label><Input type="number" value={editing.included_users} onChange={e=>setEditing({...editing, included_users:parseInt(e.target.value||0)})} /></div>
              <div><Label>Included Storage (GB)</Label><Input type="number" step="0.1" value={editing.included_storage_gb} onChange={e=>setEditing({...editing, included_storage_gb:parseFloat(e.target.value||0)})} /></div>
              <div><Label>Per Extra User ₹</Label><Input type="number" value={editing.per_extra_user_price} onChange={e=>setEditing({...editing, per_extra_user_price:parseFloat(e.target.value||0)})} /></div>
              <div><Label>Per Extra GB ₹</Label><Input type="number" value={editing.per_extra_gb_price} onChange={e=>setEditing({...editing, per_extra_gb_price:parseFloat(e.target.value||0)})} /></div>
              <div className="flex items-center gap-2"><input type="checkbox" checked={editing.is_active} onChange={e=>setEditing({...editing, is_active:e.target.checked})} /> <span className="text-sm">Active</span></div>
              <div className="flex items-center gap-2"><input type="checkbox" checked={editing.is_featured} onChange={e=>setEditing({...editing, is_featured:e.target.checked})} /> <span className="text-sm">Featured</span></div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <Button variant="outline" onClick={()=>setEditing(null)}>Cancel</Button>
              <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="sa-plan-save"><Save className="w-4 h-4 mr-2" /> Save</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
