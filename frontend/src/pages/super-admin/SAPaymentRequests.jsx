import { useEffect, useState } from "react";
import saApi from "@/lib/saApi";
import api, { API, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { BadgeIndianRupee, CheckCircle2, XCircle, Eye } from "lucide-react";
import { toast } from "sonner";

const statusBadge = {
  pending_verification: "bg-amber-100 text-amber-700",
  success: "bg-emerald-100 text-emerald-700",
  rejected: "bg-rose-100 text-rose-700",
  pending: "bg-slate-100 text-slate-700",
  awaiting_confirmation: "bg-amber-100 text-amber-700",
};

export default function SAPaymentRequests() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("pending_verification");
  const [openRow, setOpenRow] = useState(null);
  const [approval, setApproval] = useState({ extend_months: "", user_limit: "", storage_limit_gb: "", notes: "" });

  const load = async () => {
    try {
      const { data } = await saApi.get(`/super-admin/payment-requests${filter ? `?status=${filter}` : ""}`);
      setItems(data);
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const startReview = (r) => {
    setOpenRow(r);
    setApproval({ extend_months: r.months || 1, user_limit: r.user_limit || "", storage_limit_gb: r.storage_limit_gb || "", notes: "" });
  };

  const approve = async () => {
    try {
      await saApi.post(`/super-admin/payment-requests/${openRow.id}/approve`, {
        extend_months: parseInt(approval.extend_months) || (openRow.months || 1),
        user_limit: approval.user_limit ? parseInt(approval.user_limit) : null,
        storage_limit_gb: approval.storage_limit_gb ? parseFloat(approval.storage_limit_gb) : null,
        notes: approval.notes,
      });
      toast.success("Payment approved & subscription extended");
      setOpenRow(null); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  const reject = async () => {
    try {
      await saApi.post(`/super-admin/payment-requests/${openRow.id}/reject`, { notes: approval.notes });
      toast.success("Payment request rejected");
      setOpenRow(null); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  return (
    <div className="p-4 md:p-8 max-w-[1400px]" data-testid="sa-payment-requests">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">UPI Verification</div>
          <h1 className="font-display text-3xl md:text-4xl font-black mt-2">Payment Requests</h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Organizations submit UPI payment proofs here. Approve to extend their subscription.</p>
        </div>
        <select value={filter} onChange={e=>setFilter(e.target.value)} className="h-10 px-3 border border-slate-200 rounded-md text-sm bg-white" data-testid="sa-pr-filter">
          <option value="pending_verification">Pending</option>
          <option value="success">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </select>
      </div>

      <div className="vault-card p-4 md:p-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Organization</th>
              <th className="px-3 py-2 hidden md:table-cell">Amount</th>
              <th className="px-3 py-2 hidden md:table-cell">Txn ID</th>
              <th className="px-3 py-2 hidden md:table-cell">Contact</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={7} className="px-3 py-10 text-center text-slate-400">No requests</td></tr>}
            {items.map(r => (
              <tr key={r.id} className="border-t border-slate-100" data-testid={`sa-pr-row-${r.id}`}>
                <td className="px-3 py-2 text-xs text-slate-500">{new Date(r.created_at).toLocaleString()}</td>
                <td className="px-3 py-2">
                  <div className="font-semibold">{r.org_name || r.org_id?.slice(0,8)}</div>
                  <div className="text-xs text-slate-400 font-mono">{r.org_key}</div>
                </td>
                <td className="px-3 py-2 hidden md:table-cell font-semibold">₹{r.amount}</td>
                <td className="px-3 py-2 hidden md:table-cell font-mono text-xs">{r.transaction_id || "-"}</td>
                <td className="px-3 py-2 hidden md:table-cell text-xs">{r.contact_number || "-"}</td>
                <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${statusBadge[r.status] || "bg-slate-100"}`}>{(r.status||"").replace("_"," ")}</span></td>
                <td className="px-3 py-2">
                  <Button size="sm" variant="outline" onClick={()=>startReview(r)} data-testid={`sa-pr-review-${r.id}`}><Eye className="w-3.5 h-3.5 mr-1" /> Review</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!openRow} onOpenChange={(o)=>{ if (!o) setOpenRow(null); }}>
        <DialogContent className="max-w-lg" data-testid="sa-pr-modal">
          <DialogHeader><DialogTitle>Payment Verification</DialogTitle></DialogHeader>
          {openRow && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg bg-slate-50 p-3 space-y-1">
                <div><span className="text-slate-500">Org:</span> <b>{openRow.org_name}</b> <span className="font-mono text-xs">{openRow.org_key}</span></div>
                <div><span className="text-slate-500">Amount:</span> <b>₹{openRow.amount}</b></div>
                <div><span className="text-slate-500">Transaction ID:</span> <span className="font-mono">{openRow.transaction_id}</span></div>
                <div><span className="text-slate-500">Paid on:</span> {openRow.paid_on}</div>
                <div><span className="text-slate-500">Contact:</span> {openRow.contact_number}</div>
                {openRow.notes && <div><span className="text-slate-500">Notes:</span> {openRow.notes}</div>}
              </div>
              {openRow.status === "pending_verification" && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <div><Label>Months</Label><Input value={approval.extend_months} onChange={e=>setApproval({...approval, extend_months: e.target.value})} data-testid="sa-pr-months" /></div>
                    <div><Label>User Limit</Label><Input value={approval.user_limit} onChange={e=>setApproval({...approval, user_limit: e.target.value})} data-testid="sa-pr-users" /></div>
                    <div><Label>Storage GB</Label><Input value={approval.storage_limit_gb} onChange={e=>setApproval({...approval, storage_limit_gb: e.target.value})} data-testid="sa-pr-storage" /></div>
                  </div>
                  <div><Label>Notes (optional)</Label><Input value={approval.notes} onChange={e=>setApproval({...approval, notes: e.target.value})} placeholder="Verified on bank statement" /></div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            {openRow?.status === "pending_verification" && (
              <>
                <Button variant="outline" onClick={reject} className="border-rose-300 text-rose-600 hover:bg-rose-50" data-testid="sa-pr-reject"><XCircle className="w-4 h-4 mr-2" /> Reject</Button>
                <Button onClick={approve} className="bg-emerald-600 hover:bg-emerald-700 text-white" data-testid="sa-pr-approve"><CheckCircle2 className="w-4 h-4 mr-2" /> Approve &amp; Extend</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
