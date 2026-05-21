import { useEffect, useState } from "react";
import saApi from "@/lib/saApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreditCard, Save } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

export default function SAPaymentConfig() {
  const [cfg, setCfg] = useState({
    razorpay_enabled: false, razorpay_key_id: "", razorpay_key_secret: "",
    payu_enabled: false, payu_merchant_key: "", payu_merchant_salt: "", payu_mode: "test",
    manual_enabled: true,
  });
  const load = async () => { try { const { data } = await saApi.get("/super-admin/payment-config"); setCfg(c=>({...c, ...data})); } catch {} };
  useEffect(() => { load(); }, []);
  const save = async () => {
    try { await saApi.put("/super-admin/payment-config", cfg); toast.success("Saved"); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  return (
    <div className="p-8 max-w-[1100px]" data-testid="sa-payment-config">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Gateways</div>
        <h1 className="font-display text-4xl font-black mt-2">Payment Configuration</h1>
        <p className="text-slate-500 mt-1">Configure Razorpay, PayU and manual subscription activation.</p>
      </div>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="vault-card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Razorpay</div></div>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cfg.razorpay_enabled} onChange={e=>setCfg({...cfg, razorpay_enabled:e.target.checked})} data-testid="sa-razorpay-toggle" /> <span className="text-sm">Enabled</span></label>
          </div>
          <div className="space-y-3 mt-4">
            <div><Label>Key ID</Label><Input value={cfg.razorpay_key_id||""} onChange={e=>setCfg({...cfg, razorpay_key_id:e.target.value})} placeholder="rzp_test_..." /></div>
            <div><Label>Key Secret</Label><Input type="password" value={cfg.razorpay_key_secret||""} onChange={e=>setCfg({...cfg, razorpay_key_secret:e.target.value})} placeholder="••••••••" /></div>
          </div>
        </div>
        <div className="vault-card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">PayU</div></div>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cfg.payu_enabled} onChange={e=>setCfg({...cfg, payu_enabled:e.target.checked})} data-testid="sa-payu-toggle" /> <span className="text-sm">Enabled</span></label>
          </div>
          <div className="space-y-3 mt-4">
            <div><Label>Merchant Key</Label><Input value={cfg.payu_merchant_key||""} onChange={e=>setCfg({...cfg, payu_merchant_key:e.target.value})} /></div>
            <div><Label>Merchant Salt</Label><Input type="password" value={cfg.payu_merchant_salt||""} onChange={e=>setCfg({...cfg, payu_merchant_salt:e.target.value})} /></div>
            <div><Label>Mode</Label>
              <select value={cfg.payu_mode||"test"} onChange={e=>setCfg({...cfg, payu_mode:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm">
                <option value="test">Test</option><option value="live">Live</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div className="vault-card p-6 mt-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Manual Activation</div></div>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cfg.manual_enabled} onChange={e=>setCfg({...cfg, manual_enabled:e.target.checked})} data-testid="sa-manual-toggle" /> <span className="text-sm">Enabled</span></label>
        </div>
        <p className="text-sm text-slate-500 mt-2">Manual: organizations pay via bank transfer / UPI, then PR TECH SRIJAN owner extends their subscription from the Org detail page.</p>
      </div>
      <div className="mt-6">
        <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="sa-payment-save"><Save className="w-4 h-4 mr-2" /> Save Configuration</Button>
      </div>
    </div>
  );
}
