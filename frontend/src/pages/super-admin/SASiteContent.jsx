import { useEffect, useRef, useState } from "react";
import saApi from "@/lib/saApi";
import { API, formatApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Save, Upload, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

const DEFAULT = {
  brand_name: "PR TECH SRIJAN",
  hero_title: "Digital Vault ERP",
  hero_subtitle: "Multi-tenant ERP for schools, NGOs, and small organizations. Secure, simple, and cloud-ready.",
  hero_cta_primary: "View Plans",
  hero_cta_secondary: "Existing Org Login",
  software_title: "What's inside the Vault?",
  software_subtitle: "Everything you need to run your daily operations.",
  pricing_title: "Pricing",
  pricing_subtitle: "Pick a plan to suit your scale.",
  footer_tagline: "© PR TECH SRIJAN — Building digital infrastructure for India's organizations.",
};

export default function SASiteContent() {
  const [c, setC] = useState(DEFAULT);
  const logoInput = useRef(null);
  const heroInput = useRef(null);
  const [uploading, setUploading] = useState("");

  const load = async () => { try { const { data } = await saApi.get("/public/site-content"); setC({...DEFAULT, ...data}); } catch {} };
  useEffect(() => { load(); }, []);

  const save = async () => {
    try { await saApi.put("/super-admin/site-content", c); toast.success("Saved"); load(); }
    catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
  };
  const upload = async (slot, file) => {
    if (!file) return;
    setUploading(slot);
    try {
      const fd = new FormData(); fd.append("slot", slot); fd.append("file", file);
      const { data } = await saApi.post("/super-admin/site-content/upload-image", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setC(prev => ({ ...prev, [`${slot}_image_id`]: data.file_id }));
      toast.success("Image uploaded");
    } catch (e) { toast.error(formatApiError(e.response?.data?.detail)); }
    finally { setUploading(""); }
  };

  const img = (slot) => c[`${slot}_image_id`] ? `${API}/public/files/${c[`${slot}_image_id`]}` : null;

  return (
    <div className="p-4 md:p-8 max-w-[1200px]" data-testid="sa-site-content">
      <div className="mb-6">
        <div className="text-[11px] tracking-[0.3em] uppercase text-[#1a3c5a]/70 font-semibold">Public Website</div>
        <h1 className="font-display text-3xl md:text-4xl font-black mt-2">Site Content</h1>
        <p className="text-slate-500 mt-1 text-sm md:text-base">Edit titles, copy, logo &amp; hero image of the marketing site.</p>
      </div>

      <div className="vault-card p-4 md:p-6 space-y-4">
        <div><Label>Brand Name (shown in nav)</Label><Input value={c.brand_name||""} onChange={e=>setC({...c, brand_name:e.target.value})} data-testid="sc-brand-name" /></div>
        <div className="grid md:grid-cols-2 gap-4">
          <div><Label>Logo</Label>
            <div className="flex items-center gap-3 mt-1">
              <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden">
                {img("logo") ? <img src={img("logo")} alt="logo" className="w-full h-full object-contain p-1" /> : <ImageIcon className="w-8 h-8 text-slate-400" />}
              </div>
              <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={(e)=>upload("logo", e.target.files?.[0])} />
              <Button type="button" variant="outline" onClick={()=>logoInput.current?.click()} disabled={uploading==="logo"} data-testid="sc-logo-upload"><Upload className="w-4 h-4 mr-2" /> {uploading==="logo"?"Uploading…":"Upload Logo"}</Button>
            </div>
          </div>
          <div><Label>Hero Image (right side of home)</Label>
            <div className="flex items-center gap-3 mt-1">
              <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden">
                {img("hero") ? <img src={img("hero")} alt="hero" className="w-full h-full object-cover" /> : <ImageIcon className="w-8 h-8 text-slate-400" />}
              </div>
              <input ref={heroInput} type="file" accept="image/*" className="hidden" onChange={(e)=>upload("hero", e.target.files?.[0])} />
              <Button type="button" variant="outline" onClick={()=>heroInput.current?.click()} disabled={uploading==="hero"} data-testid="sc-hero-upload"><Upload className="w-4 h-4 mr-2" /> {uploading==="hero"?"Uploading…":"Upload Hero Image"}</Button>
            </div>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 font-semibold mb-3">Home — Hero</div>
          <div className="space-y-3">
            <div><Label>Hero Title</Label><Input value={c.hero_title||""} onChange={e=>setC({...c, hero_title:e.target.value})} data-testid="sc-hero-title" /></div>
            <div><Label>Hero Subtitle</Label><Textarea rows={2} value={c.hero_subtitle||""} onChange={e=>setC({...c, hero_subtitle:e.target.value})} data-testid="sc-hero-subtitle" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Primary CTA</Label><Input value={c.hero_cta_primary||""} onChange={e=>setC({...c, hero_cta_primary:e.target.value})} /></div>
              <div><Label>Secondary CTA</Label><Input value={c.hero_cta_secondary||""} onChange={e=>setC({...c, hero_cta_secondary:e.target.value})} /></div>
            </div>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 font-semibold mb-3">Software Page</div>
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={c.software_title||""} onChange={e=>setC({...c, software_title:e.target.value})} /></div>
            <div><Label>Subtitle</Label><Textarea rows={2} value={c.software_subtitle||""} onChange={e=>setC({...c, software_subtitle:e.target.value})} /></div>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 font-semibold mb-3">Pricing Page</div>
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={c.pricing_title||""} onChange={e=>setC({...c, pricing_title:e.target.value})} /></div>
            <div><Label>Subtitle</Label><Textarea rows={2} value={c.pricing_subtitle||""} onChange={e=>setC({...c, pricing_subtitle:e.target.value})} /></div>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="text-[11px] uppercase tracking-widest text-slate-500 font-semibold mb-3">Footer</div>
          <div><Label>Tagline</Label><Input value={c.footer_tagline||""} onChange={e=>setC({...c, footer_tagline:e.target.value})} /></div>
        </div>

        <div className="pt-4">
          <Button onClick={save} className="bg-[#1a3c5a] text-white" data-testid="sc-save"><Save className="w-4 h-4 mr-2" /> Save Content</Button>
        </div>
      </div>
    </div>
  );
}
