import { useEffect, useRef, useState } from "react";
import api, { formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Camera, MapPin, ShieldCheck, CheckCircle2, XCircle, AlertCircle, Loader2, RefreshCw, LogOut, Coffee, LogIn } from "lucide-react";
import { loadFaceModels, detectDescriptor, getGeolocation } from "@/lib/faceApi";
import { toast } from "sonner";

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const p1 = lat1*Math.PI/180, p2 = lat2*Math.PI/180;
  const dp = (lat2-lat1)*Math.PI/180, dl = (lng2-lng1)*Math.PI/180;
  const a = Math.sin(dp/2)**2 + Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;
  return 2*R*Math.asin(Math.sqrt(a));
}

export default function Attendance() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [stage, setStage] = useState("idle"); // idle | starting | ready | busy | done | error
  const [loc, setLoc] = useState(null);
  const [locWatching, setLocWatching] = useState(false);
  const [settings, setSettings] = useState(null);
  const [today, setToday] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [faceLive, setFaceLive] = useState({ detected: false, distance: null }); // live face detection from preview
  const [submitting, setSubmitting] = useState(false);
  const watchIdRef = useRef(null);

  useEffect(() => {
    (async () => {
      try { await loadFaceModels(); setModelsReady(true); } catch (e) { setError("Failed to load face models. Check internet."); }
      try { const { data } = await api.get("/attendance/today"); setToday(data); } catch {}
      try { const { data } = await api.get("/attendance/settings"); setSettings(data); } catch {}
    })();
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (watchIdRef.current !== null) navigator.geolocation?.clearWatch(watchIdRef.current);
    };
  }, []);

  // distance + inside-radius live status
  const radiusInfo = (() => {
    if (!settings || !loc || settings.location_lat == null) return null;
    const dist = haversine(settings.location_lat, settings.location_lng, loc.lat, loc.lng);
    const allowed = settings.radius_meters || 100;
    const effective = allowed + (loc.accuracy || 0) + 10;
    return { distance: Math.round(dist), allowed, inside: dist <= effective, effective: Math.round(effective) };
  })();

  const startCamera = async () => {
    setStage("starting"); setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480, height: 360 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // location watch
      if (watchIdRef.current === null && navigator.geolocation) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => setLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
          (err) => setError("Location: " + err.message),
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
        );
        setLocWatching(true);
      }
      // start face polling
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(async () => {
        try {
          const d = await detectDescriptor(videoRef.current);
          setFaceLive({ detected: !!d, distance: d ? "ok" : null });
        } catch { setFaceLive({ detected: false, distance: null }); }
      }, 1500);
      setStage("ready");
    } catch (e) {
      setError("Camera permission required: " + e.message); setStage("error");
    }
  };

  const submit = async (kind = "in") => {
    if (!loc) { toast.error("Location not available"); return; }
    setSubmitting(true); setError("");
    try {
      const desc = await detectDescriptor(videoRef.current);
      if (!desc) { setError("Could not detect a face. Look at the camera clearly."); setSubmitting(false); return; }
      const { data } = await api.post("/attendance/checkin", {
        face_descriptor: desc, lat: loc.lat, lng: loc.lng,
        accuracy: loc.accuracy, kind,
      });
      setResult(data); setStage("done");
      const label = kind === "in" ? `Marked IN: ${data.status?.replace("_"," ")}` :
                    kind === "out" ? `Marked OUT: ${data.out_status?.replace("_"," ")}` :
                    kind === "break_start" ? "Break started" : "Break ended";
      toast.success(label);
      // refresh today record
      try { const { data: t } = await api.get("/attendance/today"); setToday(t); } catch {}
      if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
      if (intervalRef.current) clearInterval(intervalRef.current);
    } catch (e) {
      const msg = formatApiError(e.response?.data?.detail) || e.message;
      setError(msg);
      toast.error(msg);
    } finally { setSubmitting(false); }
  };

  const reset = () => {
    setStage("idle"); setResult(null); setError(""); setFaceLive({ detected: false, distance: null });
    if (streamRef.current) { streamRef.current.getTracks().forEach(t=>t.stop()); streamRef.current = null; }
  };

  const tRec = today?.record;
  const hasIn = tRec?.checkin_time;
  const hasOut = tRec?.checkout_time;
  const lastBreak = (tRec?.breaks || []).slice(-1)[0];
  const onBreak = lastBreak && !lastBreak.end_time;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto" data-testid="attendance-page">
      <div className="mb-6">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Daily Check-in</div>
        <h1 className="font-display text-3xl md:text-4xl font-black text-[#0f172a] mt-2">Mark Attendance</h1>
        <p className="text-slate-500 mt-1 text-sm md:text-base">Live face + GPS verification. No uploads.</p>
      </div>

      {today && !today.linked && (
        <div className="vault-card p-5 mb-5 border-l-4 border-amber-400 bg-amber-50/50">
          <div className="flex items-start gap-3"><AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div><div className="font-semibold">Your user is not linked to a staff record</div>
              <div className="text-sm text-slate-500 mt-1">Ask admin to link from User Management.</div></div></div>
        </div>
      )}

      {/* Status pills */}
      <div className="vault-card p-5 mb-4" data-testid="att-status">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-slate-500 mb-2">Today's Status</div>
        <div className="flex flex-wrap gap-2">
          {hasIn ? (
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold"><CheckCircle2 className="w-3 h-3 inline mr-1" /> IN: {tRec.checkin_local} ({tRec.status?.replace("_"," ")})</span>
          ) : <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">IN: not marked</span>}
          {hasOut ? (
            <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold"><LogOut className="w-3 h-3 inline mr-1" /> OUT: {tRec.checkout_local} ({tRec.out_status?.replace("_"," ")})</span>
          ) : hasIn ? <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">OUT: not marked</span> : null}
          {onBreak && <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-semibold"><Coffee className="w-3 h-3 inline mr-1" /> On break since {lastBreak.start_local}</span>}
        </div>
      </div>

      <div className="vault-card p-4 md:p-6">
        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <div className="aspect-[4/3] bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center relative">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              {stage === "idle" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/70">
                  <Camera className="w-12 h-12 mb-3" /><p>Camera not started</p>
                </div>
              )}
            </div>
            {/* Live indicators */}
            <div className="mt-3 space-y-2" data-testid="att-live-indicators">
              <div className={`flex items-center justify-between p-2 rounded-lg ${faceLive.detected ? "bg-emerald-50" : "bg-slate-50"}`}>
                <div className="flex items-center gap-2 text-sm"><ShieldCheck className={`w-4 h-4 ${faceLive.detected ? "text-emerald-600" : "text-slate-400"}`} /> Face</div>
                <span className={`text-xs font-semibold ${faceLive.detected ? "text-emerald-700" : "text-slate-400"}`}>{faceLive.detected ? "Match Ready" : (stage === "ready" ? "Not Detected" : "Idle")}</span>
              </div>
              <div className={`flex items-center justify-between p-2 rounded-lg ${radiusInfo ? (radiusInfo.inside ? "bg-emerald-50" : "bg-rose-50") : "bg-slate-50"}`} data-testid="att-loc-indicator">
                <div className="flex items-center gap-2 text-sm"><MapPin className={`w-4 h-4 ${radiusInfo ? (radiusInfo.inside ? "text-emerald-600" : "text-rose-600") : "text-slate-400"}`} /> Location</div>
                {!radiusInfo ? <span className="text-xs font-semibold text-slate-400">Waiting GPS…</span> :
                 radiusInfo.inside ? <span className="text-xs font-semibold text-emerald-700">Location Valid ({radiusInfo.distance}m / {radiusInfo.allowed}m)</span> :
                 <span className="text-xs font-semibold text-rose-700">Outside — {radiusInfo.distance - radiusInfo.allowed}m beyond radius</span>}
              </div>
              {loc && <div className="text-[10px] text-slate-400 font-mono">{loc.lat.toFixed(5)}, {loc.lng.toFixed(5)} (acc ±{Math.round(loc.accuracy)}m)</div>}
            </div>
          </div>
          <div>
            {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 mb-3" data-testid="att-error">{error}</div>}
            {stage === "idle" && (
              <Button onClick={startCamera} className="w-full bg-[#1a3c5a] text-white" disabled={!modelsReady} data-testid="attendance-start">
                {!modelsReady ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading face models…</> : <><Camera className="w-4 h-4 mr-2" /> Start Camera</>}
              </Button>
            )}
            {stage === "starting" && <Button disabled className="w-full"><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Starting…</Button>}
            {stage === "ready" && (
              <div className="space-y-2">
                {!hasIn && (
                  <Button onClick={() => submit("in")} disabled={submitting || !radiusInfo?.inside || !faceLive.detected}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" data-testid="attendance-capture">
                    {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying…</> : <><LogIn className="w-4 h-4 mr-2" /> Capture &amp; Mark IN</>}
                  </Button>
                )}
                {hasIn && !hasOut && (
                  <>
                    <Button onClick={() => submit("out")} disabled={submitting || !radiusInfo?.inside || !faceLive.detected}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white" data-testid="attendance-out">
                      {submitting ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying…</> : <><LogOut className="w-4 h-4 mr-2" /> Mark OUT</>}
                    </Button>
                    {!onBreak ? (
                      <Button onClick={() => submit("break_start")} disabled={submitting} variant="outline" className="w-full" data-testid="attendance-break-start">
                        <Coffee className="w-4 h-4 mr-2" /> Start Break
                      </Button>
                    ) : (
                      <Button onClick={() => submit("break_end")} disabled={submitting} variant="outline" className="w-full border-amber-400 text-amber-700" data-testid="attendance-break-end">
                        <Coffee className="w-4 h-4 mr-2" /> End Break
                      </Button>
                    )}
                  </>
                )}
                {hasIn && hasOut && (
                  <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                    <div className="font-display text-lg font-black mt-2">Day Complete</div>
                    <div className="text-xs text-slate-500 mt-1">IN {tRec.checkin_local} → OUT {tRec.checkout_local}</div>
                  </div>
                )}
              </div>
            )}
            {stage === "done" && result && (
              <div className="p-5 rounded-lg bg-emerald-50 border border-emerald-200 text-center" data-testid="att-result">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <div className="font-display text-xl font-black mt-2">Marked!</div>
                <div className="uppercase text-sm text-emerald-700 font-bold tracking-wider">{result.out_status?.replace("_"," ") || result.status?.replace("_"," ")}</div>
              </div>
            )}
            <div className="mt-4 text-xs text-slate-500 space-y-1">
              <p>📷 Face must match. Be in well-lit area, look straight.</p>
              <p>📍 You must be within {settings?.radius_meters || 100}m of the configured office location.</p>
            </div>
            {(stage === "done" || stage === "error") && (
              <Button onClick={reset} variant="outline" className="w-full mt-3"><RefreshCw className="w-4 h-4 mr-2" /> Reset</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
