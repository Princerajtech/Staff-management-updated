import { Link } from "react-router-dom";
import { ShieldCheck, Users, FileCheck2, Camera, MapPin, KeySquare, Cloud, Trash2, FileSymlink, History, SlidersHorizontal, Settings, AlertTriangle, CheckCircle2, ArrowRight } from "lucide-react";

const Step = ({ n, title, children }) => (
  <div className="vault-card p-6">
    <div className="flex items-center gap-3 mb-3">
      <div className="w-9 h-9 rounded-full bg-[#1a3c5a] text-white font-bold flex items-center justify-center">{n}</div>
      <div className="font-display font-bold text-lg">{title}</div>
    </div>
    <p className="text-sm text-slate-600 leading-relaxed">{children}</p>
  </div>
);

const Module = ({ icon: Icon, title, desc }) => (
  <div className="vault-card p-5 flex gap-4">
    <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#1a3c5a] flex items-center justify-center shrink-0">
      <Icon className="w-5 h-5" />
    </div>
    <div>
      <div className="font-semibold text-[#0f172a]">{title}</div>
      <div className="text-sm text-slate-500 mt-1 leading-relaxed">{desc}</div>
    </div>
  </div>
);

export default function Software() {
  return (
    <div data-testid="public-software">
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-10">
        <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">The Software</div>
        <h1 className="font-display text-5xl md:text-6xl font-black text-[#0f172a] mt-3">Digital Vault ERP</h1>
        <p className="mt-4 text-slate-600 max-w-3xl text-lg leading-relaxed">
          A complete staff record management system: identity, financials, scanned documents, attendance, issuance — all in one auth-protected vault.
        </p>
      </section>

      <section className="max-w-7xl mx-auto px-6 pb-16">
        <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase mb-5">How it works</div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          <Step n="1" title="Get your Unique Key">PR TECH SRIJAN issues a private organization key (e.g. GARDENIA). Share with your team only.</Step>
          <Step n="2" title="Two-Step Login">Enter the key first, your branded login page opens. Then enter email & password.</Step>
          <Step n="3" title="Setup Branding">Admin uploads logo, login background, sets school/clinic name, custom form fields.</Step>
          <Step n="4" title="Onboard Staff">Add identity, financials, scan documents, register face photo for attendance.</Step>
        </div>
      </section>

      <section className="bg-slate-50/70">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase mb-5">Modules included</div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Module icon={Users} title="Staff Master" desc="Identity, parentage, contact, branch, joining date, class assignment." />
            <Module icon={FileCheck2} title="Scan Vault" desc="Upload Aadhaar, PAN, Passbook, Marksheet, profile photo. Preview + auth download." />
            <Module icon={AlertTriangle} title="Original Document Tracker" desc="Track which original marksheet is held with serial no and notes." />
            <Module icon={FileSymlink} title="Document Issue / Return" desc="Issue originals to staff with reason + expected return date. A4 dual receipts." />
            <Module icon={Camera} title="Face Attendance" desc="Live photo capture + face match against admin-registered photo. No upload allowed." />
            <Module icon={MapPin} title="Geo-Fenced Check-in" desc="Admin sets office GPS + radius. Outside the fence = attendance blocked." />
            <Module icon={Cloud} title="ZIP Backup" desc="Per-staff PDF + scanned files + CSV manifest, downloaded by branch/status." />
            <Module icon={Trash2} title="Recycle Bin" desc="Soft delete + restore. Permanent purge available to admin only." />
            <Module icon={KeySquare} title="User & Permissions" desc="Per-button permission switches. Hide / show modules based on role." />
            <Module icon={History} title="Activity Audit" desc="Every login, edit, delete, upload, issue, return logged with timestamp." />
            <Module icon={SlidersHorizontal} title="Form Builder" desc="Add custom fields & document slots. Locked defaults + admin-added extras." />
            <Module icon={Settings} title="Control Panel" desc="Update branding, ID prefix, padding & auto-increment counter." />
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <div className="text-[11px] tracking-[0.3em] text-[#1a3c5a]/70 font-semibold uppercase">Attendance Flow</div>
            <h2 className="font-display text-4xl font-black text-[#0f172a] mt-3">Live face + geo verification</h2>
            <ol className="mt-6 space-y-3 text-slate-700">
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> Staff logs in with their organization credentials.</li>
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> Goes to <b>Mark Attendance</b>, allows camera + location.</li>
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> Live photo captured (no upload option).</li>
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> Face matched with admin-registered photo.</li>
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> GPS verified within configured radius.</li>
              <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" /> Marked Present / Short Leave / Half Day per admin time slots.</li>
            </ol>
          </div>
          <div className="vault-card p-8 bg-gradient-to-br from-blue-50 to-white">
            <ShieldCheck className="w-10 h-10 text-[#1a3c5a]" />
            <div className="mt-4 font-display font-bold text-xl text-[#0f172a]">Admin Time Slots</div>
            <ul className="mt-3 text-sm text-slate-600 space-y-2">
              <li><b>Present</b> — until configured time (e.g. 09:30)</li>
              <li><b>Short Leave</b> — between present_until and short_leave_until (late arrival window)</li>
              <li><b>Half Day</b> — between short_leave_until and half_day_until</li>
              <li><b>Late / Absent</b> — after half_day_until</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-20">
        <div className="vault-card p-10 text-center">
          <h3 className="font-display text-3xl font-black">See pricing tailored to your size</h3>
          <p className="text-slate-500 mt-2">Pay only for the users and storage you need.</p>
          <Link to="/pricing" className="mt-6 inline-flex items-center gap-2 px-6 h-12 rounded-lg bg-[#1a3c5a] hover:bg-[#0e2236] text-white font-semibold" data-testid="software-cta-pricing">View Plans <ArrowRight className="w-4 h-4" /></Link>
        </div>
      </section>
    </div>
  );
}
