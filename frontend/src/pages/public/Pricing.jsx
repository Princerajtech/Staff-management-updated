import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "@/lib/api";
import { CheckCircle2, Sparkles } from "lucide-react";

export default function Pricing() {
  const [plans, setPlans] = useState([]);
  const [users, setUsers] = useState(10);
  const [storage, setStorage] = useState(5);
  const [months, setMonths] = useState(1);

  useEffect(() => {
    fetch(`${API}/public/plans`).then(r=>r.json()).then(setPlans).catch(()=>{});
  }, []);

  const calc = (p) => {
    const extraU = Math.max(0, users - (p.included_users||0));
    const extraG = Math.max(0, storage - (p.included_storage_gb||0));
    const monthly = (p.monthly_base_price||0) + extraU * (p.per_extra_user_price||0) + extraG * (p.per_extra_gb_price||0);
    return Math.round(monthly * Math.max(1, months));
  };

  return (
    <div data-testid="public-pricing">
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-10 text-center">
        <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">Subscription Plans</div>
        <h1 className="font-display text-5xl md:text-6xl font-black text-[#0f172a] mt-3">Simple, transparent pricing</h1>
        <p className="mt-4 text-slate-600 max-w-2xl mx-auto">Pay a flat base price per month. Need more users or storage? Add only what you need.</p>
      </section>

      {/* Calculator */}
      <section className="max-w-5xl mx-auto px-6">
        <div className="vault-card p-6 md:p-8 bg-white" data-testid="price-calc">
          <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">Estimate your cost</div>
          <div className="grid md:grid-cols-3 gap-6 mt-4">
            <div>
              <label className="text-sm font-semibold text-slate-700">Users</label>
              <input type="range" min="1" max="200" value={users} onChange={(e)=>setUsers(parseInt(e.target.value))} className="w-full mt-2" data-testid="slider-users" />
              <div className="text-2xl font-display font-black text-[#1a3c5a]">{users}</div>
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700">Storage (GB)</label>
              <input type="range" min="1" max="500" value={storage} onChange={(e)=>setStorage(parseInt(e.target.value))} className="w-full mt-2" data-testid="slider-storage" />
              <div className="text-2xl font-display font-black text-[#1a3c5a]">{storage} GB</div>
            </div>
            <div>
              <label className="text-sm font-semibold text-slate-700">Billing Period (months)</label>
              <input type="range" min="1" max="12" value={months} onChange={(e)=>setMonths(parseInt(e.target.value))} className="w-full mt-2" data-testid="slider-months" />
              <div className="text-2xl font-display font-black text-[#1a3c5a]">{months} mo</div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-3 gap-6">
          {plans.length === 0 && <div className="col-span-3 text-center text-slate-500 py-16">Loading plans…</div>}
          {plans.map((p) => (
            <div key={p.id} className={`vault-card p-7 relative ${p.is_featured ? "ring-2 ring-amber-400 bg-gradient-to-br from-amber-50/50 to-white" : ""}`} data-testid={`plan-${p.name.toLowerCase()}`}>
              {p.is_featured && (
                <div className="absolute -top-3 right-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-[#0e2236] text-[11px] tracking-widest font-bold uppercase">
                  <Sparkles className="w-3 h-3" /> Most Popular
                </div>
              )}
              <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">{p.name}</div>
              <div className="mt-1 text-slate-500 text-sm">{p.description}</div>
              <div className="mt-6 font-display">
                <span className="text-4xl font-black text-[#0f172a]">₹{p.monthly_base_price}</span>
                <span className="text-slate-500 text-sm"> / month base</span>
              </div>
              <div className="mt-2 text-xs text-slate-500">Includes {p.included_users} users, {p.included_storage_gb} GB storage</div>

              <div className="mt-5 pt-5 border-t border-slate-100">
                <div className="text-[11px] tracking-[0.2em] text-slate-500 font-semibold uppercase">Your Estimate</div>
                <div className="font-display text-3xl font-black text-[#1a3c5a] mt-1">₹{calc(p)}</div>
                <div className="text-xs text-slate-500">for {users} users · {storage} GB · {months} mo</div>
              </div>

              <ul className="mt-6 space-y-2 text-sm text-slate-700">
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> ₹{p.per_extra_user_price}/extra user/month</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> ₹{p.per_extra_gb_price}/extra GB/month</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> All modules unlocked</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> Face + geo attendance</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> ZIP backups, audit logs</li>
              </ul>

              <a href="mailto:owner@prtechsrijan.com?subject=Subscription%20Request%20-%20Plan" className={`mt-7 inline-flex w-full items-center justify-center gap-2 h-11 rounded-lg font-semibold ${p.is_featured ? "bg-amber-400 hover:bg-amber-300 text-[#0e2236]" : "bg-[#1a3c5a] hover:bg-[#0e2236] text-white"}`} data-testid={`plan-cta-${p.name.toLowerCase()}`}>
                Contact to Subscribe
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-20">
        <div className="vault-card p-10 text-center bg-slate-50/70">
          <h3 className="font-display text-2xl font-black">Already have a subscription?</h3>
          <p className="text-slate-500 mt-2">Use your organization unique key to access the vault.</p>
          <Link to="/login" className="mt-6 inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-[#1a3c5a] hover:bg-[#0e2236] text-white font-semibold" data-testid="pricing-cta-login">Login Now</Link>
        </div>
      </section>
    </div>
  );
}
