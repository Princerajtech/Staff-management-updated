import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapPin, Save, UserCheck, Camera, Calendar, Loader2 } from "lucide-react";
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
    present_until: "09:30", short_leave_until: "10:30", half_day_until: "13:00", enabled: true,
  });
  const [records, setRecords] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));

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
  useEffect(() => { load(); }, [date]);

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
    <div className="p-8 max-w-[1400px]" data-testid="attendance-admin">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Attendance</div>
        <h1 className="font-display text-4xl font-black text-[#0f172a] mt-2">Attendance Management</h1>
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
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div><Label>Present until</Label><Input value={settings.present_until||""} onChange={e=>setSettings({...settings, present_until: e.target.value})} placeholder="09:30" /></div>
              <div><Label>Short leave until</Label><Input value={settings.short_leave_until||""} onChange={e=>setSettings({...settings, short_leave_until: e.target.value})} placeholder="10:30" /></div>
              <div><Label>Half day until</Label><Input value={settings.half_day_until||""} onChange={e=>setSettings({...settings, half_day_until: e.target.value})} placeholder="13:00" /></div>
            </div>
            <label className="inline-flex items-center gap-2 pt-2"><input type="checkbox" checked={!!settings.enabled} onChange={e=>setSettings({...settings, enabled: e.target.checked})} /> <span className="text-sm">Enabled</span></label>
            <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="att-save"><Save className="w-4 h-4 mr-2" /> Save Settings</Button>
          </div>
        </div>
        <StaffFaceRegistration />
      </div>

      <div className="vault-card p-6 mt-7">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2"><Calendar className="w-5 h-5 text-[#1a3c5a]" /><div className="font-display font-bold text-lg">Records</div></div>
          <Input type="date" value={date} onChange={e=>setDate(e.target.value)} className="w-auto" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider">
              <tr><th className="px-3 py-2">Staff</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Time</th><th className="px-3 py-2">Location</th><th className="px-3 py-2">Match Δ</th></tr>
            </thead>
            <tbody>
              {records.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400">No records for this date</td></tr>}
              {records.map(r => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-medium">{r.staff_name}</td>
                  <td className="px-3 py-2"><span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-700 uppercase">{r.status?.replace("_"," ")}</span></td>
                  <td className="px-3 py-2 text-xs text-slate-500">{r.checkin_local}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{r.lat?.toFixed(5)}, {r.lng?.toFixed(5)}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{r.face_distance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
