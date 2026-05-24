import { useEffect, useRef, useState } from "react";
import saApi from "@/lib/saApi";
import { API } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CreditCard, Save, Upload, QrCode, BadgeIndianRupee } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

export default function SAPaymentConfig() {
  const [cfg, setCfg] = useState({
    razorpay_enabled: false, razorpay_key_id: "", razorpay_key_secret: "",
    payu_enabled: false, payu_merchant_key: "", payu_merchant_salt: "", payu_mode: "test",
    manual_enabled: true,
    upi_enabled: false, upi_id: "", upi_payee_name: "", upi_qr_file_id: null,
    upi_instructions: "Scan the QR code and pay. Then fill the form below with your transaction details.",
  });
  const qrInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const load = async () => { try { const { data } = await saApi.get("/super-admin/payment-config"); setCfg(c=>({...c, ...data})); } catch {} };
  useEffect(() => { load(); }, []);
  const save = async () => {
    try { await saApi.put("/super-admin/payment-config", cfg); toast.success("Saved"); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  const uploadQR = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await saApi.post("/super-admin/upload-upi-qr", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setCfg(c => ({ ...c, upi_qr_file_id: data.file_id }));
      toast.success("QR uploaded");
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
    finally { setUploading(false); }
  };
  const qrUrl = cfg.upi_qr_file_id ? `${API}/public/files/${cfg.upi_qr_file_id}` : null;

  return (
    <div className="p-4 md:p-8 max-w-[1200px]" data-testid="sa-payment-config">
      <div className="mb-6">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Gateways</div>
        <h1 className="font-display text-3xl md:text-4xl font-black mt-2">Payment Configuration</h1>
        <p className="text-slate-500 mt-1 text-sm md:text-base">Configure Razorpay, PayU, UPI and manual subscription activation.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="vault-card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Razorpay</div></div>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cfg.razorpay_enabled} onChange={e=>setCfg({...cfg, razorpay_enabled:e.target.checked})} data-testid="sa-razorpay-toggle" /> <span className="text-sm">Enabled</span></label>
          </div>
          <div className="space-y-3 mt-4">
            <div><Label>Key ID</Label><Input value={cfg.razorpay_key_id||""} onChange={e=>setCfg({...cfg, razorpay_key_id:e.target.value})} placeholder="rzp_test_..." /></div>
            <div><Label>Key Secret</Label><Input type="password" value={cfg.razorpay_key_secret||""} onChange={e=>setCfg({...cfg, razorpay_key_secret:e.target.value})} placeholder="••••••••" /></div>
          </div>
        </div>
        <div className="vault-card p-5">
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

      <div className="vault-card p-5 mt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><BadgeIndianRupee className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">UPI (QR Code)</div></div>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!!cfg.upi_enabled} onChange={e=>setCfg({...cfg, upi_enabled:e.target.checked})} data-testid="sa-upi-toggle" /> <span className="text-sm">Enabled</span></label>
        </div>
        <p className="text-sm text-slate-500 mt-2">When enabled, organizations will see the QR code below + a form to submit their UPI transaction details. You verify &amp; approve from the <b>Payment Requests</b> tab.</p>
        <div className="grid md:grid-cols-2 gap-5 mt-4">
          <div className="space-y-3">
            <div><Label>UPI ID</Label><Input value={cfg.upi_id||""} onChange={e=>setCfg({...cfg, upi_id:e.target.value})} placeholder="example@oksbi" data-testid="sa-upi-id" /></div>
            <div><Label>Payee Name</Label><Input value={cfg.upi_payee_name||""} onChange={e=>setCfg({...cfg, upi_payee_name:e.target.value})} placeholder="PR TECH SRIJAN" data-testid="sa-upi-name" /></div>
            <div>
              <Label>Instructions (shown to org)</Label>
              <Textarea rows={3} value={cfg.upi_instructions||""} onChange={e=>setCfg({...cfg, upi_instructions:e.target.value})} data-testid="sa-upi-instructions" />
            </div>
            <div>
              <Label>QR Code Image</Label>
              <input ref={qrInput} type="file" accept="image/*" className="hidden" onChange={(e)=>uploadQR(e.target.files?.[0])} />
              <Button type="button" variant="outline" onClick={()=>qrInput.current?.click()} disabled={uploading} data-testid="sa-upi-upload-qr">
                <Upload className="w-4 h-4 mr-2" /> {uploading ? "Uploading…" : (cfg.upi_qr_file_id ? "Replace QR" : "Upload QR")}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-center">
            {qrUrl ? (
              <div className="text-center">
                <img src={qrUrl} alt="UPI QR" className="w-52 h-52 object-contain border rounded-lg p-2 bg-white shadow-sm" data-testid="sa-upi-qr-preview" />
                <div className="text-xs text-slate-400 mt-2"><QrCode className="w-3 h-3 inline" /> Live Preview</div>
              </div>
            ) : (
              <div className="w-52 h-52 border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-400 text-sm">
                <QrCode className="w-10 h-10 mb-2" />
                No QR uploaded
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="vault-card p-5 mt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Manual Activation</div></div>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={cfg.manual_enabled} onChange={e=>setCfg({...cfg, manual_enabled:e.target.checked})} data-testid="sa-manual-toggle" /> <span className="text-sm">Enabled</span></label>
        </div>
        <p className="text-sm text-slate-500 mt-2">Manual: organizations pay via bank transfer / cheque, then PR TECH SRIJAN owner extends their subscription from the Org detail page.</p>
      </div>

      <div className="mt-6">
        <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="sa-payment-save"><Save className="w-4 h-4 mr-2" /> Save Configuration</Button>
      </div>
    </div>
  );
}
