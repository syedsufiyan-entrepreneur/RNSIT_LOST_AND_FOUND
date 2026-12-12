"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { reportSchema, IMAGE_TYPES, type ReportInput } from "@/lib/validation";
import type { Analysis } from "@/lib/ai-analysis";
const MAX_RAW_BYTES = 15 * 1024 * 1024;   // what we accept from the phone/camera; it is shrunk before upload
import { CATEGORIES, CAMPUS_LOCATIONS, categoryLabel } from "@/lib/constants";
import { createReport } from "@/actions/reports";
import { compressImage } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select, Label, FieldError } from "@/components/ui/form";

type AutoFill =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; data: Analysis };

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function ReportForm({ type, aiEnabled = false }: { type: "lost" | "found"; aiEnabled?: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<File | null>(null);   // compressed copy, reused by analysis and upload
  const [autoFill, setAutoFill] = useState<AutoFill>({ status: "idle" });
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<ReportInput>({ resolver: zodResolver(reportSchema), defaultValues: { type, category: "other" } });
  const lost = type === "lost";

  function onFile(f: File | null) {
    setError(undefined);
    setAutoFill({ status: "idle" });
    setPrepared(null);
    if (f && !IMAGE_TYPES.includes(f.type)) { setError("Use a JPG, PNG or WebP image."); return; }
    if (f && f.size > MAX_RAW_BYTES) { setError("Image must be smaller than 15 MB."); return; }
    setFile(f);
  }

  function applyAnalysis(d: Analysis) {
    if (d.item_name) setValue("item_name", d.item_name, { shouldDirty: true, shouldValidate: true });
    if (d.category) setValue("category", d.category, { shouldDirty: true, shouldValidate: true });
    if (d.primary_color) setValue("color", d.primary_color, { shouldDirty: true });
    // Only trust a brand the model was reasonably confident about.
    if (d.brand && d.confidence.brand >= 0.5) setValue("brand", d.brand, { shouldDirty: true });
    if (d.description) setValue("description", d.description, { shouldDirty: true, shouldValidate: true });
    const features = [...d.distinguishing_features];
    if (d.material) features.push(`Material: ${d.material}`);
    if (d.condition) features.push(`Condition: ${d.condition}`);
    if (features.length) setValue("distinguishing_features", features.join("; "), { shouldDirty: true });
  }

  async function analyzePhoto() {
    if (!file) return;
    setError(undefined);
    setAutoFill({ status: "loading" });
    let toSend = prepared;
    try {
      if (!toSend) { toSend = await compressImage(file); setPrepared(toSend); }
    } catch {
      setAutoFill({ status: "error", message: "Could not process that image. Try another photo." });
      return;
    }
    try {
      const fd = new FormData();
      fd.append("file", toSend);
      const res = await fetch("/api/ai/analyze", { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAutoFill({ status: "error", message: j.error ?? "Photo analysis failed. You can still fill the form yourself." });
        return;
      }
      applyAnalysis(j as Analysis);
      setAutoFill({ status: "done", data: j as Analysis });
    } catch {
      setAutoFill({ status: "error", message: "Could not reach the photo analysis service. You can still fill the form yourself." });
    }
  }

  const submit = (values: ReportInput) => start(async () => {
    setError(undefined);
    let image_path: string | undefined;
    if (file) {
      let toSend = prepared ?? file;
      try { if (!prepared) { toSend = await compressImage(file); setPrepared(toSend); } } catch { setError("Could not process that image. Try another photo or submit without one."); return; }
      const fd = new FormData(); fd.append("file", toSend);
      const up = await fetch("/api/upload", { method: "POST", body: fd });
      const j = await up.json().catch(() => ({}));
      if (!up.ok) { setError(j.error ?? "Image upload failed. Try a smaller image or submit without one."); return; }
      image_path = j.id;
    }
    const res = await createReport({ ...values, type, image_path });
    if (res.error) setError(res.error); else router.push(`/reports/${res.id}`);
  });

  return (
    <form onSubmit={handleSubmit(submit)} className="grid gap-4 md:grid-cols-2" noValidate>
      <div className="md:col-span-2"><Label htmlFor="item_name">Item name</Label><Input id="item_name" {...register("item_name")} /><FieldError msg={errors.item_name?.message} /></div>
      <div><Label htmlFor="category">Category</Label><Select id="category" {...register("category")}>{CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>
      <div><Label htmlFor="color">Colour</Label><Input id="color" {...register("color")} /></div>
      <div><Label htmlFor="brand">Brand</Label><Input id="brand" {...register("brand")} /></div>
      <div><Label htmlFor="location">{lost ? "Last-seen campus location" : "Location found"}</Label><Input id="location" list="locs" {...register("location")} /><datalist id="locs">{CAMPUS_LOCATIONS.map((l) => <option key={l} value={l} />)}</datalist><FieldError msg={errors.location?.message} /></div>
      <div><Label htmlFor="event_date">{lost ? "Date lost" : "Date found"}</Label><Input id="event_date" type="date" max={new Date().toISOString().slice(0, 10)} {...register("event_date")} /><FieldError msg={errors.event_date?.message} /></div>
      <div><Label htmlFor="event_time">Approximate time</Label><Input id="event_time" type="time" {...register("event_time")} /></div>
      <div className="md:col-span-2"><Label htmlFor="description">Description</Label><Textarea id="description" {...register("description")} /><FieldError msg={errors.description?.message} /></div>
      <div className="md:col-span-2"><Label htmlFor="distinguishing_features">{lost ? "Distinguishing characteristics" : "Visible distinguishing characteristics"}</Label><Textarea id="distinguishing_features" {...register("distinguishing_features")} /></div>
      {lost ? (
        <div className="md:col-span-2"><Label htmlFor="verification_info">Private ownership-verification details (optional)</Label><Textarea id="verification_info" placeholder="e.g. what is inside, a wallpaper, a scratch location. Only you and administrators can see this." {...register("verification_info")} /></div>
      ) : (
        <div className="md:col-span-2"><Label htmlFor="handover_location">Where the item is now (private)</Label><Input id="handover_location" placeholder="e.g. with the department office" {...register("handover_location")} /><p className="mt-1 text-xs text-muted-foreground">Do not post ID numbers or other secret identifying details; keep those back for verification.</p></div>
      )}
      <div className="md:col-span-2">
        <Label htmlFor="image">Photo {lost ? "(optional)" : ""}</Label>
        <Input id="image" type="file" accept={IMAGE_TYPES.join(",")} onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      </div>
      <div className="md:col-span-2 rounded-xl border border-dashed border-input bg-surface2/40 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">AI photo analysis</p>
            <p className="text-xs text-muted-foreground">
              {aiEnabled ? "Auto-fill the form from a photo. Review and edit everything before submitting." : "Auto-fill the form from a photo of the item."}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={analyzePhoto} disabled={!aiEnabled || !file || autoFill.status === "loading"}>
            {autoFill.status === "loading" ? "Analyzing…" : "Analyze photo"}
          </Button>
        </div>
        <div aria-live="polite" className="mt-2 text-xs">
          {!aiEnabled && (
            <p className="rounded-lg bg-muted p-2 text-muted-foreground">
              Photo analysis is not configured yet. Add <code>AI_API_KEY</code> to <code>.env</code> and restart the server to turn it on.
            </p>
          )}
          {autoFill.status === "error" && <p className="rounded-lg bg-red-500/10 p-2 text-red-700 dark:text-red-300">{autoFill.message}</p>}
          {autoFill.status === "done" && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {autoFill.data.category && <span className="rounded-full border border-border bg-muted px-2 py-0.5">{categoryLabel(autoFill.data.category)}</span>}
                {autoFill.data.primary_color && <span className="rounded-full border border-border bg-muted px-2 py-0.5">{autoFill.data.primary_color}</span>}
                {autoFill.data.brand && <span className="rounded-full border border-border bg-muted px-2 py-0.5">{autoFill.data.brand}</span>}
                {autoFill.data.material && <span className="rounded-full border border-border bg-muted px-2 py-0.5">{autoFill.data.material}</span>}
                <span className="rounded-full border border-border bg-muted px-2 py-0.5 capitalize">{autoFill.data.condition}</span>
              </div>
              <p className="text-muted-foreground">
                Confidence — category {pct(autoFill.data.confidence.category)} · colour {pct(autoFill.data.confidence.color)} · brand {pct(autoFill.data.confidence.brand)}
              </p>
              {autoFill.data.image_quality === "poor" && <p className="text-amber-700 dark:text-amber-300">The photo is unclear, so check the suggestions carefully.</p>}
              {autoFill.data.contains_sensitive_info && <p className="text-amber-700 dark:text-amber-300">This photo may contain personal details ({autoFill.data.sensitive_elements.join(", ")}). Those details were kept out of the form; do not add them to the public description.</p>}
              {autoFill.data.other_items.length > 0 && <p className="text-muted-foreground">Also visible: {autoFill.data.other_items.join(", ")}</p>}
              {autoFill.data.notes && <p className="text-muted-foreground">{autoFill.data.notes}</p>}
            </div>
          )}
        </div>
      </div>
      {error && <p role="alert" className="md:col-span-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? "Submitting…" : lost ? "Submit lost report" : "Submit found report"}</Button></div>
    </form>
  );
}
