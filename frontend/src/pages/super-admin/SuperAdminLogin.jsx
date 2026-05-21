import { useState } from "react";
import { useNavigate, Navigate, Link } from "react-router-dom";
import { useSuperAdmin } from "@/context/SuperAdminContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Crown, Mail, KeyRound, ShieldCheck, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

export default function SuperAdminLogin() {
  const { sa, login } = useSuperAdmin();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (sa) return <Navigate to="/super-admin" replace />;

  const onSubmit = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      toast.success("Welcome, owner");
      nav("/super-admin");
    } catch (err) {
      const msg = formatApiError(err.response?.data?.detail) || "Login failed";
      setError(msg); toast.error(msg);
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "linear-gradient(160deg,#0e2236 0%, #1a3c5a 100%)" }} data-testid="sa-login-page">
      <form onSubmit={onSubmit} className="w-full max-w-md bg-white rounded-2xl p-8 shadow-2xl">
        <Link to="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-slate-600" data-testid="sa-back-home">
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Link>
        <div className="flex items-center gap-3 mt-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
            <Crown className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-[10px] tracking-[0.3em] text-slate-500 uppercase">PR TECH SRIJAN</div>
            <h1 className="font-display text-2xl font-black text-[#0f172a]">Super Admin</h1>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-500">Authorized owners only. This portal controls all organizations.</p>

        <div className="mt-7 space-y-5">
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-[0.2em] text-slate-600">Email</Label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required className="pl-9 h-11" data-testid="sa-email" />
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-[0.2em] text-slate-600">Password</Label>
            <div className="relative">
              <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required className="pl-9 h-11" data-testid="sa-password" />
            </div>
          </div>
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}
          <Button type="submit" disabled={loading} className="w-full h-11 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold" data-testid="sa-submit">
            {loading ? "AUTHENTICATING…" : "UNLOCK SUPER ADMIN"}
          </Button>
        </div>
        <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5" /> Hidden gateway — not linked from public site.
        </div>
      </form>
    </div>
  );
}
