import { useEffect, useState } from "react";
import { useNavigate, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import api, { API, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShieldCheck, Lock, Mail, KeyRound, ArrowRight, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export default function LoginPage() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState(1); // 1: key, 2: creds
  const [orgKey, setOrgKey] = useState(localStorage.getItem("last_org_key") || "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [brand, setBrand] = useState({
    school_name: "Digital Vault", school_tagline: "PR TECH SRIJAN",
    login_title: "Sign in", login_subtitle: "Enter your organization key to continue.",
    login_image_file_id: null, school_logo_file_id: null,
  });

  if (user) return <Navigate to="/app" replace />;

  const verifyKey = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const { data } = await api.post("/public/verify-key", { org_key: orgKey.trim().toUpperCase() });
      setBrand((b) => ({ ...b, ...data }));
      localStorage.setItem("last_org_key", orgKey.trim().toUpperCase());
      // pre-fill admin email for demo org
      if (data.org_key === "GARDENIA") setEmail("admin@gardenia.com");
      setStep(2);
    } catch (err) {
      const msg = formatApiError(err.response?.data?.detail) || "Invalid key";
      setError(msg); toast.error(msg);
    } finally { setLoading(false); }
  };

  const doLogin = async (e) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password, orgKey.trim().toUpperCase());
      toast.success("Welcome back");
      nav("/app");
    } catch (err) {
      const msg = formatApiError(err.response?.data?.detail) || "Login failed";
      setError(msg); toast.error(msg);
    } finally { setLoading(false); }
  };

  const bgUrl = brand.login_image_file_id ? `${API}/public/files/${brand.login_image_file_id}` : null;
  const logoUrl = brand.school_logo_file_id ? `${API}/public/files/${brand.school_logo_file_id}` : null;

  return (
    <div className="min-h-screen grid md:grid-cols-2" data-testid="login-page">
      <div className="relative hidden md:flex flex-col justify-between p-12 text-white overflow-hidden"
           style={{
             background: bgUrl
               ? `linear-gradient(160deg, rgba(26,60,90,0.85) 0%, rgba(14,34,54,0.92) 100%), url(${bgUrl}) center/cover`
               : "linear-gradient(160deg, #1a3c5a 0%, #0e2236 100%)"
           }}>
        <div className="absolute inset-0 vault-grain opacity-50" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full"
             style={{ background: "radial-gradient(circle, rgba(245,158,11,0.18), transparent 70%)" }} />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur flex items-center justify-center border border-white/20 overflow-hidden">
            {logoUrl ? <img src={logoUrl} alt="logo" className="w-full h-full object-contain p-1" />
              : <ShieldCheck className="w-6 h-6 text-amber-300" />}
          </div>
          <div>
            <div className="text-xs tracking-[0.3em] uppercase text-amber-200/80">{brand.school_name || "Digital Vault"}</div>
            <div className="font-display font-extrabold text-xl">{brand.school_tagline || "PR TECH SRIJAN"}</div>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="font-display text-5xl font-black leading-tight">Secure.<br/>Organized.<br/><span className="text-amber-300">Digitalized.</span></h1>
          <p className="mt-6 text-white/70 leading-relaxed">
            Every staff record, every document, sealed in a fortress-grade vault.
          </p>
        </div>

        <div className="relative z-10 text-xs text-white/50 tracking-widest">
          DEVELOPED BY <span className="text-amber-300 font-semibold">PR TECH SRIJAN</span>
        </div>
      </div>

      <div className="flex items-center justify-center p-8 md:p-12 bg-white">
        <div className="w-full max-w-md space-y-7">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-slate-600" data-testid="login-back-home">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to website
            </Link>
            <div className="inline-flex items-center gap-2 text-[10px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase mt-3">
              <Lock className="w-3.5 h-3.5" /> Secure Gateway
            </div>
            <h2 className="font-display text-4xl font-black text-[#0f172a]" data-testid="login-title-text">
              {step === 1 ? "Enter Organization Key" : (brand.login_title || "Sign in")}
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              {step === 1 ? "Provided by PR TECH SRIJAN at the time of onboarding." : (brand.login_subtitle || "Use your credentials.")}
            </p>
          </div>

          {step === 1 ? (
            <form onSubmit={verifyKey} className="space-y-7" data-testid="login-form-key">
              <div className="space-y-2">
                <Label htmlFor="orgkey" className="text-xs uppercase tracking-[0.2em] text-slate-600">Organization Key</Label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="orgkey" value={orgKey} onChange={(e) => setOrgKey(e.target.value.toUpperCase())}
                         className="pl-9 h-11 font-mono tracking-widest" placeholder="e.g. GARDENIA" data-testid="login-orgkey" required />
                </div>
              </div>
              {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" data-testid="login-error">{error}</div>}
              <Button type="submit" disabled={loading} className="w-full h-11 bg-[#1a3c5a] hover:bg-[#112a40] text-white font-semibold tracking-wide" data-testid="login-verify-key">
                {loading ? "VERIFYING…" : "CONTINUE"} <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
              <div className="text-xs text-slate-400 pt-4 border-t border-slate-100 space-y-1">
                <div>Don't have a key? <Link to="/pricing" className="text-[#1a3c5a] font-semibold">View plans</Link></div>
                <div>Demo key: <span className="font-mono text-slate-600">GARDENIA</span></div>
              </div>
            </form>
          ) : (
            <form onSubmit={doLogin} className="space-y-7" data-testid="login-form">
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                <div>
                  <div className="text-[10px] tracking-[0.2em] text-slate-500 uppercase">Organization</div>
                  <div className="font-semibold text-[#0f172a]">{brand.org_name || brand.name}</div>
                </div>
                <button type="button" onClick={() => setStep(1)} className="text-xs text-[#1a3c5a] font-semibold hover:underline" data-testid="login-change-org">Change</button>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-xs uppercase tracking-[0.2em] text-slate-600">Email or User ID</Label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="email" type="text" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9 h-11" placeholder="you@company.com or staff-id" data-testid="login-email" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-xs uppercase tracking-[0.2em] text-slate-600">Password</Label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9 h-11" placeholder="••••••••" data-testid="login-password" required />
                </div>
              </div>

              {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" data-testid="login-error">{error}</div>}

              <Button type="submit" disabled={loading} className="w-full h-11 bg-[#1a3c5a] hover:bg-[#112a40] text-white font-semibold tracking-wide" data-testid="login-submit">
                {loading ? "AUTHENTICATING…" : "ENTER THE VAULT"}
              </Button>
              {orgKey === "GARDENIA" && (
                <div className="text-xs text-slate-400 pt-4 border-t border-slate-100">
                  Demo: <span className="text-slate-600 font-mono">admin@gardenia.com</span> / <span className="text-slate-600 font-mono">Admin@123</span>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
