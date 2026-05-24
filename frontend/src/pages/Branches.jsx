import { useEffect, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Building2, Plus, Edit3, Trash2, MapPin, Phone, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

const empty = { name: "", address: "", phone: "", head: "", is_active: true };

export default function Branches() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    try { const { data } = await api.get("/branches"); setItems(data); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  useEffect(() => { load(); }, []);

  if (user?.role !== "admin") {
    return <div className="p-6"><div className="vault-card p-8 text-center">
      <div className="font-display text-lg font-bold">Admin Only</div>
      <div className="text-sm text-slate-500 mt-1">Branches can only be managed by the organization admin.</div>
    </div></div>;
  }

  const startCreate = () => { setEditing(null); setForm(empty); setOpen(true); };
  const startEdit = (b) => { setEditing(b); setForm({ name: b.name, address: b.address||"", phone: b.phone||"", head: b.head||"", is_active: b.is_active !== false }); setOpen(true); };

  const save = async () => {
    if (!form.name.trim()) return toast.error("Branch name is required");
    try {
      if (editing) {
        await api.patch(`/branches/${editing.id}`, form);
        toast.success("Branch updated");
      } else {
        await api.post("/branches", form);
        toast.success("Branch added");
      }
      setOpen(false); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete branch "${b.name}"?`)) return;
    try { await api.delete(`/branches/${b.id}`); toast.success("Branch deleted"); load(); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  return (
    <div className="p-4 md:p-8 max-w-[1200px]" data-testid="branches-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Locations</div>
          <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Branches</h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Add new offices or branches. Staff records use these.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#1a3c5a] hover:bg-[#112a40] text-white h-11 px-5" onClick={startCreate} data-testid="branch-add-btn">
              <Plus className="w-4 h-4 mr-2" /> Add Branch
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md" data-testid="branch-dialog">
            <DialogHeader><DialogTitle>{editing ? "Edit Branch" : "Add Branch"}</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Branch Name *</Label><Input value={form.name} onChange={e=>setForm({...form, name: e.target.value})} placeholder="e.g. Main Office, North Wing" data-testid="branch-name" /></div>
              <div><Label>Address</Label><Input value={form.address} onChange={e=>setForm({...form, address: e.target.value})} data-testid="branch-address" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Phone</Label><Input value={form.phone} onChange={e=>setForm({...form, phone: e.target.value})} data-testid="branch-phone" /></div>
                <div><Label>Head / Manager</Label><Input value={form.head} onChange={e=>setForm({...form, head: e.target.value})} data-testid="branch-head" /></div>
              </div>
              <label className="flex items-center gap-2 text-sm pt-1">
                <Switch checked={form.is_active} onCheckedChange={(v)=>setForm({...form, is_active: v})} />
                <span>Active</span>
              </label>
            </div>
            <DialogFooter>
              <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="branch-save">{editing ? "Update" : "Create"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.length === 0 && <div className="text-slate-400 text-center py-12 md:col-span-3">No branches yet</div>}
        {items.map((b) => (
          <div key={b.id} className="vault-card p-5" data-testid={`branch-card-${b.id}`}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#1a3c5a]" />
                <div className="font-display text-lg font-bold">{b.name}</div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => startEdit(b)} data-testid={`branch-edit-${b.id}`}><Edit3 className="w-3.5 h-3.5" /></Button>
                <Button size="sm" variant="outline" onClick={() => remove(b)} className="border-rose-300 text-rose-600 hover:bg-rose-50" data-testid={`branch-del-${b.id}`}><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </div>
            <div className="text-sm text-slate-500 mt-3 space-y-1.5">
              {b.address && <div className="flex items-start gap-1.5"><MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /><span>{b.address}</span></div>}
              {b.phone && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /><span>{b.phone}</span></div>}
              {b.head && <div className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /><span>{b.head}</span></div>}
              {!b.is_active && <div className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded inline-block">Inactive</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
