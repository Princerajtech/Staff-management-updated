import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Database, Users, Calendar, CreditCard, AlertTriangle, CheckCircle2, ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

function formatBytes(b) {
  if (!b) return "0 B";
  const u = ["B","KB","MB","GB","TB"]; let i = 0; let n = b;
  while (n >= 1024 && i < u.length-1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${u[i]}`;
}

export default function Subscription() {
  const [info, setInfo] = useState(null);
  const [payCfg, setPayCfg] = useState({});
  const [payments, setPayments] = useState([]);
  const [req, setReq] = useState({ months: 1, user_limit: "", storage_limit_gb: "", method: "manual" });

  const load = async () => {
    try {
      const [a, b, c] = await Promise.all([
        api.get("/my-org"), api.get("/payment-config"), api.get("/payments"),
      ]);
      setInfo(a.data); setPayCfg(b.data); setPayments(c.data);
      if (a.data?.org?.user_limit) setReq(r => ({ ...r, user_limit: a.data.org.user_limit, storage_limit_gb: a.data.org.storage_limit_gb }));
    } catch {}
  };
  useEffect(() => { load(); }, []);

  const initPay = async () => {
    try {
      const { data } = await api.post("/payment/init", {
        months: parseInt(req.months||1),
        user_limit: req.user_limit ? parseInt(req.user_limit) : null,
        storage_limit_gb: req.storage_limit_gb ? parseFloat(req.storage_limit_gb) : null,
        method: req.method,
      });
      if (data.method === "manual") {
        toast.success("Payment request created. Contact PR TECH SRIJAN with your payment ID.");
      } else {
        toast.success(`Order created — amount: ₹${data.amount}. Gateway integration pending.`);
      }
      load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  if (!info) return <div className="p-8 text-slate-400">Loading…</div>;
  const o = info.org; const usage = info.usage || {};
  const storagePct = (usage.storage_bytes || 0) / (info.storage_limit_bytes || 1) * 100;
  const userPct = (usage.user_count || 0) / (info.user_limit || 1) * 100;

  return (
    <div className="p-8 max-w-[1300px]" data-testid="subscription-page">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">My Subscription</div>
        <h1 className="font-display text-4xl font-black mt-2">Billing &amp; Plan</h1>
      </div>

      {o.status !== "active" && (
        <div className="mb-6 p-5 rounded-xl border-l-4 border-amber-500 bg-amber-50/60 flex items-start gap-3" data-testid="sub-warning">
          <AlertTriangle className="w-5 h-5 text-amber-600 mt-1" />
          <div>
            <div className="font-semibold">Action required: <span className="uppercase">{o.status?.replace("_"," ")}</span></div>
            <div className="text-sm text-slate-600 mt-1">Renew or upgrade below to continue using all features.</div>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-5 mb-7">
        <div className="vault-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Users className="w-4 h-4" /> USERS</div>
          <div className="font-display text-3xl font-black mt-1">{usage.user_count || 0} / {info.user_limit}</div>
          <div className="h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
            <div className={`h-full ${userPct >= 100 ? "bg-red-500" : userPct > 80 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, userPct)}%` }} />
          </div>
        </div>
        <div className="vault-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Database className="w-4 h-4" /> STORAGE</div>
          <div className="font-display text-3xl font-black mt-1">{formatBytes(usage.storage_bytes)} / {o.storage_limit_gb} GB</div>
          <div className="h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
            <div className={`h-full ${storagePct >= 100 ? "bg-red-500" : storagePct > 80 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, storagePct)}%` }} />
          </div>
        </div>
        <div className="vault-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Calendar className="w-4 h-4" /> RENEWS</div>
          <div className="font-display text-xl font-bold mt-1">{o.subscription_end ? new Date(o.subscription_end).toLocaleDateString() : "—"}</div>
          <div className="text-xs text-slate-500 mt-2">Plan: {info.plan?.name || "—"}</div>
        </div>
      </div>

      <div className="vault-card p-6">
        <div className="flex items-center gap-2 mb-4"><ArrowUpCircle className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Renew / Upgrade</div></div>
        <div className="grid md:grid-cols-4 gap-3">
          <div><Label>Months</Label><Input type="number" min="1" value={req.months} onChange={e=>setReq({...req, months:e.target.value})} /></div>
          <div><Label>New User Limit</Label><Input value={req.user_limit} onChange={e=>setReq({...req, user_limit:e.target.value})} /></div>
          <div><Label>New Storage (GB)</Label><Input value={req.storage_limit_gb} onChange={e=>setReq({...req, storage_limit_gb:e.target.value})} /></div>
          <div><Label>Method</Label>
            <select value={req.method} onChange={e=>setReq({...req, method:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm">
              {payCfg.razorpay_enabled && <option value="razorpay">Razorpay</option>}
              {payCfg.payu_enabled && <option value="payu">PayU</option>}
              {payCfg.manual_enabled !== false && <option value="manual">Manual (Bank/UPI)</option>}
            </select>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <Button onClick={initPay} className="bg-[#1a3c5a] text-white" data-testid="sub-init-pay"><CreditCard className="w-4 h-4 mr-2" /> Initiate Payment</Button>
          <div className="text-xs text-slate-500">Manual: Order is created and PR TECH SRIJAN will extend your subscription once payment is received.</div>
        </div>
      </div>

      <div className="vault-card p-6 mt-6">
        <h3 className="font-display font-bold text-lg mb-4">Payment History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider">
              <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Method</th><th className="px-3 py-2">Months</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Notes</th></tr>
            </thead>
            <tbody>
              {payments.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-400">No payments yet</td></tr>}
              {payments.map(p => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-xs text-slate-500">{new Date(p.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2 capitalize">{p.method}</td>
                  <td className="px-3 py-2">{p.months}</td>
                  <td className="px-3 py-2 font-semibold">₹{p.amount}</td>
                  <td className="px-3 py-2"><span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${p.status === "success" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{p.status?.toUpperCase()}</span></td>
                  <td className="px-3 py-2 text-slate-500 text-xs font-mono">{p.id.slice(0,8)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
