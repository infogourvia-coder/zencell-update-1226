"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TerritoryCheck() {
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const check = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const res = await fetch("/api/public/territories/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state, district }) });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Could not check territory");
      setResult(data);
    } catch (e: any) { setError(e.message || "Check failed"); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className="h-11 border-input bg-background" aria-label="State" />
        <Input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className="h-11 border-input bg-background" aria-label="District" />
      </div>
      <Button type="button" onClick={check} disabled={loading || !state.trim() || !district.trim()} className="bg-primary text-primary-foreground hover:bg-primary/90">
        {loading ? "Checking..." : "Check availability"}
      </Button>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {result && (
        <div className={`rounded-lg border p-4 text-sm leading-6 ${result.available ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-950"}`} role="status">
          {result.available ? (
            <p><span className="font-semibold">Open for discussion.</span> {result.district}, {result.state} is not currently marked as assigned. Submit the enquiry form and our team will confirm availability.</p>
          ) : (
            <p><span className="font-semibold">Currently assigned / not open.</span> {result.district}, {result.state} is marked as {String(result.status).toLowerCase()}. You can still submit an enquiry for nearby areas or future availability.</p>
          )}
        </div>
      )}
    </div>
  );
}
