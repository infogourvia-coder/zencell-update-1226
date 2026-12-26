"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateBusinessTimezoneSetting } from "@/actions/admin/system/business-timezone";
import { COMMON_TIMEZONES } from "@/lib/business-time";

export function BusinessTimezoneForm({ initialTimeZone }: { initialTimeZone: string }) {
  const [timeZone, setTimeZone] = useState(initialTimeZone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedTz, setSavedTz] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedTz(null);
    setSaving(true);
    try {
      const res = await updateBusinessTimezoneSetting({ timeZone });
      if (!res.ok) {
        setError(res.error || "Failed to save timezone");
        toast.error(res.error || "Failed to save timezone");
        return;
      }
      const next = res.timeZone || timeZone;
      setTimeZone(next);
      setSavedTz(next);
      toast.success(`Business timezone saved (${next}).`);
    } catch {
      const msg = "Unexpected error saving business timezone.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="business-timezone" className="text-sm font-medium">
          Business Timezone (IANA)
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="business-timezone"
            list="common-timezones"
            value={timeZone}
            onChange={(e) => {
              setTimeZone(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Asia/Kolkata"
            className="max-w-xs"
            disabled={saving}
          />
          <datalist id="common-timezones">
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz} />
            ))}
          </datalist>
          <Button type="submit" disabled={saving} className="sm:w-auto">
            {saving ? "Saving..." : "Save Timezone"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Used for &ldquo;today&rdquo; metric boundaries (default: Asia/Kolkata).
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
      {savedTz ? (
        <p className="text-xs font-medium text-emerald-700">
          Active timezone updated to {savedTz}. Reload the page to refresh the UTC window preview.
        </p>
      ) : null}
    </form>
  );
}
