import { useEffect, useState } from "react";
import saApi from "@/lib/saApi";
import { Activity } from "lucide-react";

export default function SAActivity() {
  const [items, setItems] = useState([]);
  useEffect(() => { saApi.get("/super-admin/activity?limit=500").then(r=>setItems(r.data)).catch(()=>{}); }, []);
  return (
    <div className="p-8 max-w-[1400px]" data-testid="sa-activity">
      <div className="mb-7">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Audit</div>
        <h1 className="font-display text-4xl font-black mt-2">Global Activity</h1>
      </div>
      <div className="vault-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider">
            <tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Org</th><th className="px-4 py-3">User</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Details</th></tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No activity yet.</td></tr>}
            {items.map(a => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(a.at).toLocaleString()}</td>
                <td className="px-4 py-3 font-mono text-xs">{a.org_id?.slice(0, 8)}</td>
                <td className="px-4 py-3">{a.user_name}</td>
                <td className="px-4 py-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-[#1a3c5a] text-xs font-semibold">{a.action}</span></td>
                <td className="px-4 py-3 text-slate-500">{a.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
