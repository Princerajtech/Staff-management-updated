import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { ShieldCheck, ArrowRight } from "lucide-react";

export default function PublicLayout() {
  const nav = useNavigate();
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-30 backdrop-blur bg-white/85 border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5" data-testid="public-logo">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#1a3c5a] to-[#0e2236] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="font-display font-extrabold text-lg leading-none">PR TECH SRIJAN</div>
              <div className="text-[10px] tracking-[0.25em] text-slate-500">DIGITAL VAULT ERP</div>
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <NavLink to="/" end className={({isActive})=>isActive?"text-[#1a3c5a]":"hover:text-[#1a3c5a]"} data-testid="nav-home">Home</NavLink>
            <NavLink to="/software" className={({isActive})=>isActive?"text-[#1a3c5a]":"hover:text-[#1a3c5a]"} data-testid="nav-software">Software</NavLink>
            <NavLink to="/pricing" className={({isActive})=>isActive?"text-[#1a3c5a]":"hover:text-[#1a3c5a]"} data-testid="nav-pricing">Pricing</NavLink>
          </nav>
          <div className="flex items-center gap-2">
            <button onClick={()=>nav("/login")} className="px-4 h-10 rounded-lg text-sm font-semibold text-[#1a3c5a] hover:bg-slate-100" data-testid="nav-login">Login</button>
            <button onClick={()=>nav("/pricing")} className="hidden sm:inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-[#1a3c5a] hover:bg-[#0e2236] text-white text-sm font-semibold" data-testid="nav-get-started">
              Get Started <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main><Outlet /></main>

      <footer className="bg-[#0e2236] text-white mt-20">
        <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="font-display font-extrabold text-lg">PR TECH SRIJAN</div>
                <div className="text-[10px] tracking-[0.25em] text-white/60">DIGITAL VAULT ERP</div>
              </div>
            </div>
            <p className="mt-4 text-sm text-white/60 leading-relaxed">Secure digital vault for schools, clinics & organizations. Manage staff, documents, attendance & subscriptions.</p>
          </div>
          <div>
            <div className="text-xs tracking-[0.25em] text-amber-300/80 font-semibold mb-3">PRODUCT</div>
            <ul className="space-y-2 text-sm text-white/70">
              <li><Link to="/software">Features</Link></li>
              <li><Link to="/pricing">Pricing</Link></li>
              <li><Link to="/login">Login</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-xs tracking-[0.25em] text-amber-300/80 font-semibold mb-3">COMPANY</div>
            <ul className="space-y-2 text-sm text-white/70">
              <li><Link to="/">About PR TECH SRIJAN</Link></li>
              <li><a href="mailto:owner@prtechsrijan.com">owner@prtechsrijan.com</a></li>
            </ul>
          </div>
          <div>
            <div className="text-xs tracking-[0.25em] text-amber-300/80 font-semibold mb-3">SUPPORT</div>
            <ul className="space-y-2 text-sm text-white/70">
              <li>Mon - Sat, 10:00 - 19:00 IST</li>
              <li>Email-based onboarding</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/40">
          © {new Date().getFullYear()} PR TECH SRIJAN. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
