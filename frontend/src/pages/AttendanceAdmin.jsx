import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { MapPin, Save, UserCheck, Camera, Calendar, Loader2, Edit3, PlusCircle } from "lucide-react";
import { loadFaceModels, detectDescriptor, getGeolocation } from "@/lib/faceApi";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

function StaffFaceRegistration() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [staff, setStaff] = useState([]);
  const [staffId, setStaffId] = useState("");
  const [stage, setStage] = useState("idle");
  const [modelsReady, setModelsReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/staff").then(r=>setStaff(r.data)).catch(()=>{});
    loadFaceModels().then(()=>setModelsReady(true)).catch(()=>setError("face models load failed"));
    return () => { if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop()); };
  }, []);

  const start = async () => {
    if (!staffId) { toast.error("Select staff first"); return; }
    setStage("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480, height: 360 } });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setStage("ready");
    } catch (e) { setError(e.message); setStage("error"); }
  };

  const register = async () => {
    setStage("capturing");
    try {
      const desc = await detectDescriptor(videoRef.current);
      if (!desc) { setError("No face detected. Try again."); setStage("ready"); return; }
      await api.post("/attendance/register-face", { staff_id: staffId, descriptor: desc });
      toast.success("Face registered");
      setStage("done");
      if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); setStage("ready"); }
  };

  return (
    <div className="vault-card p-6" data-testid="face-register">
      <div className="flex items-center gap-2 mb-4"><UserCheck className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Register Staff Face</div></div>
      <p className="text-sm text-slate-500 mb-4">Capture each staff's reference face on this device. Used as the match source during their daily check-in.</p>
      <div className="grid md:grid-cols-2 gap-5">
        <div>
          <Label>Select Staff</Label>
          <select value={staffId} onChange={e=>setStaffId(e.target.value)} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" data-testid="face-staff-select">
            <option value="">— Choose —</option>
            {staff.map(s => <option key={s.id} value={s.id}>{s.staff_code} — {s.full_name}</option>)}
          </select>
          <div className="text-xs text-slate-500 mt-2">{modelsReady ? "Face models ready" : "Loading models…"}</div>
          {error && <div className="mt-3 p-2 rounded bg-red-50 text-red-700 text-xs">{error}</div>}
          <div className="mt-4 flex gap-2">
            {stage === "idle" && <Button onClick={start} disabled={!staffId || !modelsReady} data-testid="face-start"><Camera className="w-4 h-4 mr-2" /> Start Camera</Button>}
            {stage === "ready" && <Button onClick={register} className="bg-emerald-600 hover:bg-emerald-700 text-white" data-testid="face-capture"><Camera className="w-4 h-4 mr-2" /> Capture &amp; Save</Button>}
            {stage === "capturing" && <Button disabled><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Capturing…</Button>}
            {stage === "done" && <div className="text-emerald-700 text-sm font-semibold">Saved ✓</div>}
          </div>
        </div>
        <div>
          <div className="aspect-[4/3] bg-slate-900 rounded-lg overflow-hidden">
            <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AttendanceAdmin() {
  const [settings, setSettings] = useState({
    location_lat: null, location_lng: null, radius_meters: 100,
    present_until: "09:30", short_leave_until: "10:30", half_day_until: "13:00",
    absent_after: "14:00", out_half_day_before: "13:00", out_early_before: "16:00",
    out_on_time_after: "17:00", enabled: true,
  });
  const [records, setRecords] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  const [editing, setEditing] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState({ staff_id: "", date: date, status: "present", checkin_local: "", checkout_local: "", out_status: "", remark: "" });

  const load = async () => {
    try {
      const { data } = await api.get("/attendance/settings");
      setSettings(s => ({ ...s, ...data }));
    } catch {}
    try {
      const { data } = await api.get(`/attendance/records?date=${date}`);
      setRecords(data);
    } catch {}
  };
  useEffect(() => { load(); api.get("/staff").then(r => setStaffList(r.data || [])).catch(()=>{}); }, [date]);

  const saveEdit = async () => {
    try {
      await api.patch(`/attendance/record/${editing.id}`, {
        status: editing.status, checkin_local: editing.checkin_local,
        checkout_local: editing.checkout_local, out_status: editing.out_status,
        remark: editing.remark,
      });
      toast.success("Record updated"); setEditing(null); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const saveManual = async () => {
    try {
      await api.post("/attendance/manual", { ...manual, date });
      toast.success("Attendance marked manually"); setManualOpen(false); load();
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  const useCurrentLocation = async () => {
    try {
      const l = await getGeolocation();
      setSettings(s => ({ ...s, location_lat: l.lat, location_lng: l.lng }));
      toast.success("Set to current location");
    } catch (e) { toast.error(e.message); }
  };

  const save = async () => {
    try {
      await api.put("/attendance/settings", settings);
      toast.success("Settings saved");
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };

  return (
    <div className="p-4 md:p-8 max-w-[1400px]" data-testid="attendance-admin">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Attendance</div>
        <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Attendance Management</h1>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="vault-card p-6">
          <div className="flex items-center gap-2 mb-4"><MapPin className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Geo-fence &amp; Time Slots</div></div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Latitude</Label><Input value={settings.location_lat ?? ""} onChange={e=>setSettings({...settings, location_lat: parseFloat(e.target.value)||null})} /></div>
              <div><Label>Longitude</Label><Input value={settings.location_lng ?? ""} onChange={e=>setSettings({...settings, location_lng: parseFloat(e.target.value)||null})} /></div>
            </div>
            <Button variant="outline" onClick={useCurrentLocation} data-testid="att-use-current-loc"><MapPin className="w-4 h-4 mr-2" /> Use My Current Location</Button>
            <div><Label>Radius (meters)</Label><Input type="number" value={settings.radius_meters||0} onChange={e=>setSettings({...settings, radius_meters: parseInt(e.target.value||0)})} data-testid="att-radius" /></div>
            <div className="pt-2 text-[11px] uppercase tracking-widest text-slate-500 font-semibold">Check-in Slots</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div><Label>Present until</Label><Input value={settings.present_until||""} onChange={e=>setSettings({...settings, present_until: e.target.value})} placeholder="09:30" /></div>
              <div><Label>Short leave until</Label><Input value={settings.short_leave_until||""} onChange={e=>setSettings({...settings, short_leave_until: e.target.value})} placeholder="10:30" /></div>
              <div><Label>Half day until</Label><Input value={settings.half_day_until||""} onChange={e=>setSettings({...settings, half_day_until: e.target.value})} placeholder="13:00" /></div>
              <div><Label>Auto-absent after</Label><Input value={settings.absent_after||""} onChange={e=>setSettings({...settings, absent_after: e.target.value})} placeholder="14:00" /></div>
            </div>
            <div className="pt-2 text-[11px] uppercase tracking-widest text-slate-500 font-semibold">Check-out Slots</div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div><Label>Half-day if out before</Label><Input value={settings.out_half_day_before||""} onChange={e=>setSettings({...settings, out_half_day_before: e.target.value})} placeholder="13:00" /></div>
              <div><Label>Early-out if before</Label><Input value={settings.out_early_before||""} onChange={e=>setSettings({...settings, out_early_before: e.target.value})} placeholder="16:00" /></div>
              <div><Label>On-time if at/after</Label><Input value={settings.out_on_time_after||""} onChange={e=>setSettings({...settings, out_on_time_after: e.target.value})} placeholder="17:00" /></div>
            </div>
            <label className="inline-flex items-center gap-2 pt-2"><input type="checkbox" checked={!!settings.enabled} onChange={e=>setSettings({...settings, enabled: e.target.checked})} /> <span className="text-sm">Enabled</span></label>
            <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="att-save"><Save className="w-4 h-4 mr-2" /> Save Settings</Button>
          </div>
        </div>
        <StaffFaceRegistration />
      </div>

      <div className="vault-card p-4 md:p-6 mt-7">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Records</div></div>
          <div className="flex items-center gap-2 flex-wrap">
            <Input type="date" value={date} onChange={e=>setDate(e.target.value)} className="w-auto" />
            <Button variant="outline" size="sm" onClick={()=>{ setManual({ staff_id: "", date, status: "present", checkin_local: "", checkout_local: "", out_status: "", remark: "" }); setManualOpen(true); }} data-testid="att-manual-add">
              <PlusCircle className="w-4 h-4 mr-1" /> Manual Mark
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider">
              <tr><th className="px-3 py-2">Staff</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 hidden md:table-cell">IN / OUT</th><th className="px-3 py-2 hidden lg:table-cell">Location</th><th className="px-3 py-2 hidden lg:table-cell">Match Δ</th><th className="px-3 py-2">Remark</th><th className="px-3 py-2"></th></tr>
            </thead>
            <tbody>
              {records.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-400">No records for this date</td></tr>}
              {records.map(r => (
                <tr key={r.id} className="border-t border-slate-100" data-testid={`att-rec-${r.id}`}>
                  <td className="px-3 py-2 font-medium">{r.staff_name}</td>
                  <td className="px-3 py-2"><span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-700 uppercase">{r.status?.replace("_"," ")}</span>{r.out_status && <span className="ml-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-700 uppercase">{r.out_status?.replace("_"," ")}</span>}</td>
                  <td className="px-3 py-2 text-xs text-slate-500 hidden md:table-cell">{r.checkin_local || "-"} / {r.checkout_local || "-"}</td>
                  <td className="px-3 py-2 text-xs text-slate-500 hidden lg:table-cell">{r.lat?.toFixed?.(5)}, {r.lng?.toFixed?.(5)} ({r.distance_m}m)</td>
                  <td className="px-3 py-2 text-xs text-slate-500 hidden lg:table-cell">{r.face_distance}</td>
                  <td className="px-3 py-2 text-xs text-slate-600">{r.remark || "-"}</td>
                  <td className="px-3 py-2"><Button size="sm" variant="outline" onClick={() => setEditing({...r})} data-testid={`att-edit-${r.id}`}><Edit3 className="w-3.5 h-3.5" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(o)=>{ if (!o) setEditing(null); }}>
        <DialogContent className="max-w-md" data-testid="att-edit-modal">
          <DialogHeader><DialogTitle>Edit Attendance — {editing?.staff_name}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div><Label>Status</Label>
                <select value={editing.status||""} onChange={e=>setEditing({...editing, status:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" data-testid="att-edit-status">
                  <option value="present">Present</option><option value="late">Late</option>
                  <option value="short_leave">Short Leave</option><option value="half_day">Half Day</option>
                  <option value="absent">Absent</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Check-in time (HH:MM)</Label><Input value={editing.checkin_local||""} onChange={e=>setEditing({...editing, checkin_local:e.target.value})} placeholder="09:15" /></div>
                <div><Label>Check-out time (HH:MM)</Label><Input value={editing.checkout_local||""} onChange={e=>setEditing({...editing, checkout_local:e.target.value})} placeholder="17:30" /></div>
              </div>
              <div><Label>Out status</Label>
                <select value={editing.out_status||""} onChange={e=>setEditing({...editing, out_status:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm">
                  <option value="">— None —</option>
                  <option value="on_time">On Time</option><option value="early_out">Early Out</option><option value="half_day_out">Half-day Out</option>
                </select>
              </div>
              <div><Label>Remark</Label><Input value={editing.remark||""} onChange={e=>setEditing({...editing, remark:e.target.value})} placeholder="Reason / note" data-testid="att-edit-remark" /></div>
            </div>
          )}
          <DialogFooter><Button onClick={saveEdit} className="bg-[#1a3c5a] text-white" data-testid="att-edit-save"><Save className="w-4 h-4 mr-2" /> Update</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-w-md" data-testid="att-manual-modal">
          <DialogHeader><DialogTitle>Manual Attendance — {date}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Staff</Label>
              <select value={manual.staff_id} onChange={e=>setManual({...manual, staff_id:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm" data-testid="att-manual-staff">
                <option value="">— Choose —</option>
                {staffList.map(s => <option key={s.id} value={s.id}>{s.staff_code} — {s.full_name}</option>)}
              </select>
            </div>
            <div><Label>Status</Label>
              <select value={manual.status} onChange={e=>setManual({...manual, status:e.target.value})} className="w-full h-10 px-3 border border-slate-200 rounded-md text-sm">
                <option value="present">Present</option><option value="late">Late</option>
                <option value="short_leave">Short Leave</option><option value="half_day">Half Day</option>
                <option value="absent">Absent</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>IN time</Label><Input value={manual.checkin_local} onChange={e=>setManual({...manual, checkin_local:e.target.value})} placeholder="09:15" /></div>
              <div><Label>OUT time</Label><Input value={manual.checkout_local} onChange={e=>setManual({...manual, checkout_local:e.target.value})} placeholder="17:30" /></div>
            </div>
            <div><Label>Remark</Label><Input value={manual.remark} onChange={e=>setManual({...manual, remark:e.target.value})} placeholder="Reason / note" /></div>
          </div>
          <DialogFooter><Button onClick={saveManual} className="bg-[#1a3c5a] text-white" data-testid="att-manual-save">Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
