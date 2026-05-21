import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Camera, MapPin, ShieldCheck, CheckCircle2, AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { loadFaceModels, detectDescriptor, getGeolocation } from "@/lib/faceApi";
import { toast } from "sonner";
import { formatApiError } from "@/lib/api";

export default function Attendance() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [modelsReady, setModelsReady] = useState(false);
  const [stage, setStage] = useState("idle"); // idle | starting | ready | capturing | submitting | done | error
  const [loc, setLoc] = useState(null);
  const [today, setToday] = useState(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    (async () => {
      try { await loadFaceModels(); setModelsReady(true); } catch (e) { setError("Failed to load face models. Check internet."); }
      try { const { data } = await api.get("/attendance/today"); setToday(data); } catch {}
    })();
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
    };
  }, []);

  const startCamera = async () => {
    setStage("starting"); setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480, height: 360 } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // get location in parallel
      try { const l = await getGeolocation(); setLoc(l); } catch (e) { setError("Location permission required: " + e.message); }
      setStage("ready");
    } catch (e) {
      setError("Camera permission required: " + e.message); setStage("error");
    }
  };

  const capture = async () => {
    if (!loc) { toast.error("Location not available"); return; }
    setStage("capturing"); setError("");
    try {
      const desc = await detectDescriptor(videoRef.current);
      if (!desc) { setError("Could not detect a face. Look at the camera clearly."); setStage("ready"); return; }
      setStage("submitting");
      const { data } = await api.post("/attendance/checkin", { face_descriptor: desc, lat: loc.lat, lng: loc.lng });
      setResult(data); setStage("done");
      toast.success(`Attendance marked: ${data.status.replace("_"," ")}`);
      if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop());
    } catch (e) {
      const msg = formatApiError(e.response?.data?.detail) || e.message;
      setError(msg); setStage("ready");
    }
  };

  const reset = () => {
    setStage("idle"); setResult(null); setError("");
    if (streamRef.current) { streamRef.current.getTracks().forEach(t=>t.stop()); streamRef.current = null; }
  };

  if (today?.marked) {
    const r = today.record;
    return (
      <div className="p-8 max-w-3xl mx-auto" data-testid="attendance-already">
        <div className="vault-card p-10 text-center">
          <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
          <h2 className="font-display text-3xl font-black mt-4">Already marked today</h2>
          <p className="text-slate-500 mt-2">Your attendance status: <span className="font-bold uppercase text-[#0f172a]">{r?.status?.replace("_"," ")}</span></p>
          <p className="text-xs text-slate-400 mt-1">at {r?.checkin_local} · face match Δ {r?.face_distance}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-4xl mx-auto" data-testid="attendance-page">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Daily Check-in</div>
        <h1 className="font-display text-4xl font-black text-[#0f172a] mt-2">Mark Attendance</h1>
        <p className="text-slate-500 mt-1">Live face capture + GPS verification. No photo upload allowed.</p>
      </div>

      {today && !today.linked && (
        <div className="vault-card p-6 mb-5 border-l-4 border-amber-400 bg-amber-50/50">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
            <div>
              <div className="font-semibold">Your user is not linked to a staff record</div>
              <div className="text-sm text-slate-500 mt-1">Ask your admin to link your login to a staff profile from User Management.</div>
            </div>
          </div>
        </div>
      )}

      <div className="vault-card p-6">
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <div className="aspect-[4/3] bg-slate-900 rounded-lg overflow-hidden flex items-center justify-center relative">
              <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
              {stage === "idle" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/70">
                  <Camera className="w-12 h-12 mb-3" />
                  <p>Camera not started</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mt-3 text-xs text-slate-500">
              <div className="inline-flex items-center gap-1"><ShieldCheck className={`w-4 h-4 ${modelsReady ? "text-emerald-500" : "text-slate-300"}`} /> Face models</div>
              <div className="inline-flex items-center gap-1"><MapPin className={`w-4 h-4 ${loc ? "text-emerald-500" : "text-slate-300"}`} /> {loc ? `${loc.lat.toFixed(5)}, ${loc.lng.toFixed(5)}` : "Location pending"}</div>
            </div>
          </div>
          <div>
            {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 mb-3">{error}</div>}
            {stage === "idle" && (
              <Button onClick={startCamera} className="w-full bg-[#1a3c5a] text-white" disabled={!modelsReady} data-testid="attendance-start">
                {!modelsReady ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading face models…</> : <><Camera className="w-4 h-4 mr-2" /> Start Camera</>}
              </Button>
            )}
            {stage === "starting" && <Button disabled className="w-full"><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Starting…</Button>}
            {(stage === "ready" || stage === "capturing" || stage === "submitting") && (
              <Button onClick={capture} disabled={!loc || stage !== "ready"} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white" data-testid="attendance-capture">
                {stage === "capturing" ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Capturing…</> :
                 stage === "submitting" ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying…</> :
                 <><Camera className="w-4 h-4 mr-2" /> Capture &amp; Mark Attendance</>}
              </Button>
            )}
            {stage === "done" && (
              <div className="p-6 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
                <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
                <div className="font-display text-2xl font-black mt-3">Marked!</div>
                <div className="uppercase text-sm text-emerald-700 font-bold tracking-wider">{result?.status?.replace("_"," ")}</div>
              </div>
            )}
            <div className="mt-4 text-xs text-slate-500 space-y-1">
              <p><b>Note:</b> Face match is required. Make sure your face is well-lit and centered.</p>
              <p>Outside your office radius? Attendance will be blocked.</p>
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
