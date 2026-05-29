import { useEffect, useState } from "react";
import api, { fileUrl } from "@/lib/api";
import { Link } from "react-router-dom";
import { User, Mail, Phone, Calendar, Building2, FileText, Camera, TrendingUp } from "lucide-react";

// SVG-based donut chart segments
function Donut({ segments, size = 200, stroke = 32 }) {
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const C = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#f1f5f9" strokeWidth={stroke} />
      {segments.map((seg, i) => {
        const len = (seg.value / total) * C;
        const el = (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
                  stroke={seg.color} strokeWidth={stroke}
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                  transform={`rotate(-90 ${cx} ${cy})`}
                  strokeLinecap="butt" />
        );
        offset += len;
        return el;
      })}
      <text x={cx} y={cy - 4} textAnchor="middle" className="font-display" fontSize="28" fontWeight="900" fill="#0f172a">{total}</text>
      <text x={cx} y={cy + 18} textAnchor="middle" fontSize="11" fill="#64748b" letterSpacing="0.2em">DAYS</text>
    </svg>
  );
}

const COLORS = {
  present: "#10b981",
  late: "#f59e0b",
  short_leave: "#f97316",
  half_day: "#3b82f6",
  absent: "#ef4444",
  leaves: "#94a3b8",
};

const LABELS = {
  present: "Present",
  late: "Late",
  short_leave: "Short Leave",
  half_day: "Half Day",
  absent: "Absent",
  leaves: "Leaves / Unmarked",
};

export default function StaffDashboard() {
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    api.get("/me/staff-profile").then(r => setProfile(r.data)).catch(()=>{});
    api.get("/me/attendance-summary").then(r => setSummary(r.data)).catch(()=>{});
  }, []);

  if (!profile) return <div className="p-8 text-slate-400">Loading…</div>;
  if (!profile.linked) {
    return (
      <div className="p-4 md:p-8 max-w-3xl">
        <div className="vault-card p-8 text-center">
          <div className="font-display text-2xl font-black">Welcome</div>
          <p className="text-slate-500 mt-2">Your account is not linked to any staff profile. Please ask your admin to link your login.</p>
        </div>
      </div>
    );
  }

  const s = profile.staff || {};
  const tally = summary?.tally || {};
  const segs = ["present","late","short_leave","half_day","absent","leaves"].map(k => ({
    key: k, value: tally[k] || 0, color: COLORS[k], label: LABELS[k]
  }));

  return (
    <div className="p-4 md:p-8 max-w-[1300px]" data-testid="staff-dashboard">
      <div className="mb-6">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">My Profile</div>
        <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Welcome, {s.full_name?.split(" ")[0]}</h1>
        <p className="text-slate-500 text-sm md:text-base">Your details &amp; attendance — view only.</p>
      </div>

      {/* Identity */}
      <div className="grid md:grid-cols-3 gap-5 mb-6">
        <div className="vault-card p-5 flex flex-col items-center text-center" data-testid="staff-profile-card">
          <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-[#1a3c5a]/10 bg-slate-100 flex items-center justify-center">
            {s.documents?.photo ? <img src={fileUrl(s.documents.photo)} alt="profile" className="w-full h-full object-cover" />
              : <User className="w-12 h-12 text-slate-400" />}
          </div>
          <div className="font-display text-xl font-black mt-3">{s.full_name}</div>
          <div className="text-xs text-slate-500 font-mono">{s.staff_code}</div>
          <div className="mt-2 inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold uppercase">{s.status}</div>
        </div>

        <div className="vault-card p-5 md:col-span-2">
          <div className="text-xs uppercase tracking-widest text-slate-500 font-semibold mb-3">Personal &amp; Service</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4 text-sm">
            <Row icon={Mail} label="Email" val={s.email} />
            <Row icon={Phone} label="Phone" val={s.phone} />
            <Row icon={Building2} label="Branch" val={s.branch} />
            <Row icon={Calendar} label="Joining Date" val={s.joining_date} />
            <Row icon={User} label="Father" val={s.father_name} />
            <Row icon={User} label="Mother" val={s.mother_name} />
            <Row label="Class" val={s.class_assigned} />
            <Row label="DOB" val={s.dob} />
            <Row label="Gender" val={s.gender} />
            <Row label="Salary" val={s.monthly_salary ? `₹${s.monthly_salary}` : "-"} />
            <Row label="Aadhaar" val={s.aadhaar_no} mono />
            <Row label="PAN" val={s.pan_no} mono />
            <Row label="Bank" val={s.bank_name} />
            <Row label="A/C No" val={s.account_no} mono />
            <Row label="IFSC" val={s.ifsc_code} mono />
            <div className="text-xs text-slate-500 italic sm:col-span-2 mt-2">📌 You can view but not edit. Contact admin for changes.</div>
          </div>
        </div>
      </div>

      {/* Attendance summary */}
      <div className="vault-card p-5 md:p-6 mb-6" data-testid="staff-attendance-summary">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-[#1a3c5a]" />
          <div className="font-display font-bold text-lg">This Month's Attendance</div>
          <div className="text-xs text-slate-500 ml-auto">{summary?.start} → {summary?.end}</div>
        </div>
        <div className="grid md:grid-cols-2 gap-6 items-center">
          <div className="flex justify-center">
            <Donut segments={segs} size={220} stroke={36} />
          </div>
          <div className="space-y-2">
            {segs.map(seg => (
              <div key={seg.key} className="flex items-center justify-between px-3 py-2 rounded bg-slate-50">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: seg.color }} />
                  <span className="text-sm font-medium">{seg.label}</span>
                </div>
                <span className="font-display text-lg font-black" style={{ color: seg.color }}>{seg.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Documents */}
      <div className="vault-card p-5 md:p-6" data-testid="staff-documents">
        <div className="flex items-center gap-2 mb-4"><FileText className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">My Documents</div></div>
        {(!profile.files || profile.files.length === 0) ? (
          <div className="text-slate-400 text-sm py-6 text-center">No documents uploaded yet</div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {profile.files.map(f => (
              <a key={f.id} href={fileUrl(f.id)} target="_blank" rel="noreferrer"
                 className="rounded-lg border border-slate-200 p-3 hover:bg-slate-50 text-center transition" data-testid={`my-doc-${f.doc_type}`}>
                <FileText className="w-8 h-8 mx-auto text-[#1a3c5a]" />
                <div className="text-xs font-semibold mt-2 truncate">{f.doc_type?.replace("extra:","")?.replace("_"," ").toUpperCase()}</div>
                <div className="text-[10px] text-slate-400 truncate">{f.original_filename}</div>
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 text-center">
        <Link to="/app/attendance" className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#1a3c5a] hover:bg-[#0e2236] text-white text-sm font-semibold transition" data-testid="goto-mark-attendance">
          <Camera className="w-4 h-4" /> Go to Mark Attendance
        </Link>
      </div>
    </div>
  );
}

function Row({ icon: Icon, label, val, mono }) {
  return (
    <div className="flex items-center gap-2">
      {Icon && <Icon className="w-3.5 h-3.5 text-slate-400" />}
      <span className="text-xs text-slate-500 min-w-[80px]">{label}:</span>
      <span className={`font-medium text-[#0f172a] truncate ${mono ? "font-mono text-xs" : ""}`}>{val || "—"}</span>
    </div>
  );
}
