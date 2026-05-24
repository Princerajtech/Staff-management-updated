import { useEffect, useState } from "react";
import api, { API, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileSpreadsheet, Download, Calendar, Filter, ChevronRight } from "lucide-react";
import { toast } from "sonner";

function ymd(d) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`;
}
function monthBounds(yearMonth) {
  const [y, m] = yearMonth.split("-").map(Number);
  const start = new Date(y, m-1, 1);
  const end = new Date(y, m, 0);
  return { start: ymd(start), end: ymd(end) };
}

const statusColor = {
  present: "bg-emerald-100 text-emerald-700",
  late: "bg-amber-100 text-amber-700",
  short_leave: "bg-amber-100 text-amber-700",
  half_day: "bg-blue-100 text-blue-700",
  absent: "bg-rose-100 text-rose-700",
};
const statusShort = { P: "Present", L: "Late", S: "Short Leave", H: "Half Day", A: "Absent" };

export default function AttendanceReport() {
  const today = new Date();
  const [mode, setMode] = useState("month"); // month | range
  const [yearMonth, setYearMonth] = useState(`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}`);
  const [start, setStart] = useState(ymd(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [end, setEnd] = useState(ymd(today));
  const [branch, setBranch] = useState("");
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [totalDays, setTotalDays] = useState(0);
  const [openStaff, setOpenStaff] = useState(null);
  const [detail, setDetail] = useState(null);

  useEffect(() => { api.get("/branches").then(r=>setBranches(r.data)).catch(()=>{}); }, []);

  const computeRange = () => {
    if (mode === "month") {
      const b = monthBounds(yearMonth);
      return b;
    }
    return { start, end };
  };

  const load = async () => {
    setLoading(true);
    const { start: s, end: e } = computeRange();
    try {
      const { data } = await api.get(`/attendance/report`, { params: { start: s, end: e, branch: branch || undefined }});
      setRows(data.rows || []); setTotalDays(data.total_days || 0);
    } catch (err) {
      toast.error(formatApiError(err.response?.data?.detail));
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [mode, yearMonth, start, end, branch]);

  const downloadXlsx = () => {
    const { start: s, end: e } = computeRange();
    const t = localStorage.getItem("vault_token") || "";
    const u = `${API}/attendance/report.xlsx?start=${s}&end=${e}${branch ? `&branch=${encodeURIComponent(branch)}` : ""}&auth=${encodeURIComponent(t)}`;
    window.open(u, "_blank");
  };

  const openStaffDetail = async (r) => {
    setOpenStaff(r); setDetail(null);
    const { start: s, end: e } = computeRange();
    try {
      const { data } = await api.get(`/attendance/staff-month`, { params: { staff_id: r.staff_id, start: s, end: e }});
      setDetail(data);
    } catch (err) { toast.error(formatApiError(err.response?.data?.detail)); }
  };

  return (
    <div className="p-4 md:p-8 max-w-[1400px]" data-testid="attendance-report-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-6">
        <div>
          <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Reports</div>
          <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Attendance Report</h1>
          <p className="text-slate-500 mt-1 text-sm md:text-base">Month-wise or custom date range. Click any staff for daily breakdown.</p>
        </div>
        <Button onClick={downloadXlsx} className="bg-emerald-600 hover:bg-emerald-700 text-white h-11" data-testid="att-report-download">
          <Download className="w-4 h-4 mr-2" /> Download Excel
        </Button>
      </div>

      <div className="vault-card p-4 md:p-6 mb-6">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label>View By</Label>
            <select value={mode} onChange={e=>setMode(e.target.value)} className="h-10 px-3 border border-slate-200 rounded-md text-sm bg-white" data-testid="att-mode">
              <option value="month">Month</option>
              <option value="range">Custom Range</option>
            </select>
          </div>
          {mode === "month" ? (
            <div>
              <Label>Month</Label>
              <Input type="month" value={yearMonth} onChange={e=>setYearMonth(e.target.value)} className="w-44" data-testid="att-month" />
            </div>
          ) : (
            <>
              <div><Label>Start Date</Label><Input type="date" value={start} onChange={e=>setStart(e.target.value)} className="w-44" data-testid="att-start" /></div>
              <div><Label>End Date</Label><Input type="date" value={end} onChange={e=>setEnd(e.target.value)} className="w-44" data-testid="att-end" /></div>
            </>
          )}
          <div>
            <Label>Branch</Label>
            <select value={branch} onChange={e=>setBranch(e.target.value)} className="h-10 px-3 border border-slate-200 rounded-md text-sm bg-white min-w-[150px]" data-testid="att-branch">
              <option value="">All Branches</option>
              {branches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
            </select>
          </div>
          <div className="text-xs text-slate-500 ml-auto"><Calendar className="w-3.5 h-3.5 inline mr-1" /> Total days in period: <b>{totalDays}</b></div>
        </div>
      </div>

      <div className="vault-card p-4 md:p-6 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-3 py-2">Staff</th>
              <th className="px-3 py-2 hidden md:table-cell">Branch</th>
              <th className="px-3 py-2 text-center">Present</th>
              <th className="px-3 py-2 text-center">Late</th>
              <th className="px-3 py-2 text-center">Short Leave</th>
              <th className="px-3 py-2 text-center">Half Day</th>
              <th className="px-3 py-2 text-center">Absent</th>
              <th className="px-3 py-2 text-center">Leaves</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-400">Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-400">No staff in this filter</td></tr>}
            {rows.map(r => (
              <tr key={r.staff_id} className="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={()=>openStaffDetail(r)} data-testid={`att-row-${r.staff_id}`}>
                <td className="px-3 py-2">
                  <div className="font-medium text-[#0f172a]">{r.staff_name}</div>
                  <div className="text-xs text-slate-400 font-mono">{r.staff_code}</div>
                </td>
                <td className="px-3 py-2 hidden md:table-cell text-slate-500">{r.branch || "-"}</td>
                <td className="px-3 py-2 text-center font-semibold text-emerald-700">{r.present}</td>
                <td className="px-3 py-2 text-center font-semibold text-amber-700">{r.late}</td>
                <td className="px-3 py-2 text-center font-semibold text-amber-700">{r.short_leave}</td>
                <td className="px-3 py-2 text-center font-semibold text-blue-700">{r.half_day}</td>
                <td className="px-3 py-2 text-center font-semibold text-rose-700">{r.absent}</td>
                <td className="px-3 py-2 text-center font-semibold text-slate-700">{r.leaves}</td>
                <td className="px-3 py-2 text-slate-400"><ChevronRight className="w-4 h-4" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!openStaff} onOpenChange={(o)=>{ if (!o) { setOpenStaff(null); setDetail(null); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" data-testid="att-staff-modal">
          <DialogHeader>
            <DialogTitle>{openStaff?.staff_name} <span className="text-xs text-slate-400 font-mono">{openStaff?.staff_code}</span></DialogTitle>
          </DialogHeader>
          {!detail ? <div className="text-slate-400 py-6 text-center">Loading…</div> : (
            <>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-xs">
                <div className="p-2 rounded bg-emerald-50 text-center"><div className="font-bold text-lg text-emerald-700">{openStaff?.present}</div><div>Present</div></div>
                <div className="p-2 rounded bg-amber-50 text-center"><div className="font-bold text-lg text-amber-700">{openStaff?.late}</div><div>Late</div></div>
                <div className="p-2 rounded bg-amber-50 text-center"><div className="font-bold text-lg text-amber-700">{openStaff?.short_leave}</div><div>Short Lv</div></div>
                <div className="p-2 rounded bg-blue-50 text-center"><div className="font-bold text-lg text-blue-700">{openStaff?.half_day}</div><div>Half Day</div></div>
                <div className="p-2 rounded bg-rose-50 text-center"><div className="font-bold text-lg text-rose-700">{openStaff?.absent}</div><div>Absent</div></div>
                <div className="p-2 rounded bg-slate-50 text-center"><div className="font-bold text-lg text-slate-700">{openStaff?.leaves}</div><div>Leaves</div></div>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] uppercase">
                    <tr><th className="px-2 py-1.5">Date</th><th className="px-2 py-1.5">Status</th><th className="px-2 py-1.5 hidden md:table-cell">Time</th><th className="px-2 py-1.5 hidden md:table-cell">Match Δ</th></tr>
                  </thead>
                  <tbody>
                    {detail.dates.map(d => {
                      const r = (detail.records || []).find(x => x.date === d);
                      return (
                        <tr key={d} className="border-t border-slate-100">
                          <td className="px-2 py-1.5 font-mono text-xs">{d}</td>
                          <td className="px-2 py-1.5">
                            {r ? <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${statusColor[r.status] || "bg-slate-100 text-slate-500"}`}>{r.status?.replace("_"," ")}</span>
                               : <span className="text-slate-400 text-xs">— not marked —</span>}
                          </td>
                          <td className="px-2 py-1.5 text-xs text-slate-500 hidden md:table-cell">{r?.checkin_local || "-"}</td>
                          <td className="px-2 py-1.5 text-xs text-slate-500 hidden md:table-cell">{r?.face_distance ?? "-"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
