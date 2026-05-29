import { Link } from "react-router-dom";
import { ShieldCheck, Lock, Users, Cloud, Camera, MapPin, Activity, Zap, CheckCircle2, ArrowRight, Building2 } from "lucide-react";

const Feature = ({ icon: Icon, title, children }) => (
  <div className="vault-card p-6">
    <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
      <Icon className="w-5 h-5" />
    </div>
    <div className="font-display font-bold text-lg text-[#0f172a]">{title}</div>
    <p className="text-sm text-slate-500 mt-2 leading-relaxed">{children}</p>
  </div>
);

export default function Home() {
  return (
    <div data-testid="public-home">
      {/* Hero */}
      <section className="relative overflow-hidden" style={{ background: "linear-gradient(160deg,#0e2236 0%, #1a3c5a 60%, #1a3c5a 100%)" }}>
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, rgba(245,158,11,0.3), transparent 40%), radial-gradient(circle at 80% 60%, rgba(56,189,248,0.25), transparent 50%)" }} />
        <div className="relative max-w-7xl mx-auto px-6 pt-20 pb-24 md:pt-28 md:pb-32 text-white">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] tracking-[0.25em] uppercase text-amber-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Trusted by schools & organizations
          </div>
          <h1 className="font-display text-5xl md:text-7xl font-black leading-[1.05] mt-6 max-w-4xl">
            Secure. Organized.<br/>
            <span className="text-amber-300">Digitalized.</span>
          </h1>
          <p className="mt-6 text-lg text-white/75 max-w-2xl leading-relaxed">
            <span className="text-amber-300 font-semibold">PR TECH SRIJAN</span> builds <span className="text-white font-semibold">Digital Vault ERP</span> — a multi-tenant SaaS for schools, clinics, and organizations to digitize staff records, manage attendance with face recognition, and run secure document vaults.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/pricing" className="inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0e2236] font-bold tracking-wide" data-testid="hero-cta-pricing">
              View Plans <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/software" className="inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold" data-testid="hero-cta-software">
              How It Works
            </Link>
            <Link to="/login" className="inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-transparent hover:bg-white/5 border border-white/15 text-white font-semibold" data-testid="hero-cta-login">
              Login
            </Link>
          </div>
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl">
            {[{n:"15+",l:"Modules"},{n:"100%",l:"Cloud-Based"},{n:"AES",l:"Storage Encrypted"},{n:"2-Step",l:"Org Login"}].map((s,i)=>(
              <div key={i}>
                <div className="font-display text-3xl font-black text-amber-300">{s.n}</div>
                <div className="text-[11px] tracking-[0.25em] text-white/55 uppercase mt-1">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Company info */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">About the Company</div>
            <h2 className="font-display text-4xl md:text-5xl font-black text-[#0f172a] mt-3">Built by <span className="text-[#1a3c5a]">PR TECH SRIJAN</span></h2>
            <p className="mt-5 text-slate-600 leading-relaxed">
              PR TECH SRIJAN is an India-based software studio specializing in compliance-grade record systems for educational institutions and small businesses. We obsess over secure document workflows — every staff file, every receipt, every check-in.
            </p>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Our flagship product, <b>Digital Vault ERP</b>, gives multi-branch organizations a single source of truth for staff identity, finances, scanned originals, attendance, and access control.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-4 max-w-md">
              {["Multi-tenant architecture", "Bank-grade storage", "Granular permissions", "Face + GPS attendance"].map((it,i)=>(
                <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> {it}
                </div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className="vault-card p-8 bg-gradient-to-br from-slate-50 to-white">
              <div className="flex items-center gap-3">
                <Building2 className="w-6 h-6 text-[#1a3c5a]" />
                <div className="font-display font-bold text-xl">For Every Organization</div>
              </div>
              <div className="mt-6 space-y-4">
                {[
                  {t:"Schools", d:"Manage teacher records, salary, scanned credentials, attendance."},
                  {t:"Clinics", d:"Doctor/staff onboarding, document originals, leave & duty rosters."},
                  {t:"NGOs / Trusts", d:"Member compliance docs, multi-branch backups, audit trails."},
                ].map((c,i)=>(
                  <div key={i} className="p-4 rounded-lg border border-slate-200 bg-white">
                    <div className="font-semibold text-[#0f172a]">{c.t}</div>
                    <div className="text-sm text-slate-500 mt-1">{c.d}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features grid */}
      <section className="bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center mb-12">
            <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">Why Digital Vault</div>
            <h2 className="font-display text-4xl md:text-5xl font-black text-[#0f172a] mt-3">Everything your organization needs</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            <Feature icon={Lock} title="Bank-Grade Vault">Encrypted storage for Aadhaar, PAN, marksheets, bank passbooks. Auth-protected downloads.</Feature>
            <Feature icon={Users} title="Staff & Permissions">Granular per-button permissions. Admin assigns who can add, edit, delete, backup or issue.</Feature>
            <Feature icon={Cloud} title="Multi-Branch Backups">One-click ZIP backups with per-staff PDF, branch/status folders, CSV manifest.</Feature>
            <Feature icon={Camera} title="Face Attendance">Live face capture + face match against registered photo. No upload, no spoofing.</Feature>
            <Feature icon={MapPin} title="Geo-Fenced Check-in">Configurable radius around your office. Outside the radius = no attendance.</Feature>
            <Feature icon={Activity} title="Activity Audit">Every login, upload, edit and delete is logged. Filter by user and action.</Feature>
            <Feature icon={Zap} title="Subscription Plans">Per-user, per-storage, monthly. Plans configurable from Super Admin.</Feature>
            <Feature icon={ShieldCheck} title="Unique Org Key">Each organization gets a unique key — log in only through your private gateway.</Feature>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="rounded-2xl shadow-lg p-10 md:p-14 text-center text-white" style={{ background: "linear-gradient(135deg, #1a3c5a 0%, #0e2236 100%)" }}>
          <h3 className="font-display text-3xl md:text-4xl font-black text-white">Ready to digitalize your organization?</h3>
          <p className="text-white/80 mt-3 max-w-xl mx-auto text-base">Pick a plan, get your unique key, onboard your team in minutes.</p>
          <div className="mt-7 flex flex-wrap gap-3 justify-center">
            <Link to="/pricing" className="inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0e2236] font-bold" data-testid="footer-cta-pricing">View Pricing</Link>
            <Link to="/login" className="inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold">Existing Org Login</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
