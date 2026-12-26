"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { CATALOGUE_CATEGORIES } from "@/lib/catalogue";
import { PCD_STATES } from "@/lib/pcd-states";
import { saveCategoryContent, saveStateContent } from "@/actions/cms/catalogue";

export function CategoryStateSeoTab({
  initialCategories,
  initialStates,
  isAdmin,
}: {
  initialCategories: Record<string, any>;
  initialStates: Record<string, any>;
  isAdmin: boolean;
}) {
  const [cats, setCats] = useState<Record<string, any>>(initialCategories ?? {});
  const [states, setStates] = useState<Record<string, any>>(initialStates ?? {});
  const [savingCats, setSavingCats] = useState(false);
  const [savingStates, setSavingStates] = useState(false);

  const patchCat = (slug: string, field: string, value: string) =>
    setCats((prev) => ({ ...prev, [slug]: { ...(prev[slug] || {}), [field]: value } }));

  const patchState = (slug: string, field: string, value: string | boolean) =>
    setStates((prev) => ({ ...prev, [slug]: { ...(prev[slug] || {}), [field]: value } }));

  const handleSaveCats = async () => {
    setSavingCats(true);
    const res = await saveCategoryContent(cats);
    setSavingCats(false);
    if ((res as any)?.error) toast.error((res as any).error);
    else toast.success("Category text & SEO saved");
  };

  const handleSaveStates = async () => {
    setSavingStates(true);
    const res = await saveStateContent(states);
    setSavingStates(false);
    if ((res as any)?.error) toast.error((res as any).error);
    else toast.success("State page text & indexing saved");
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">Category Pages (7)</h3>
            <p className="text-xs text-muted-foreground">Customize intro copy, SEO title, and meta description per category.</p>
          </div>
          <Button size="sm" onClick={handleSaveCats} disabled={!isAdmin || savingCats}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {savingCats ? "Saving..." : "Save categories"}
          </Button>
        </div>
        <div className="space-y-3">
          {CATALOGUE_CATEGORIES.map((c) => {
            const entry = cats[c.slug] || {};
            return (
              <div key={c.slug} className="space-y-2 rounded-md border p-4">
                <div className="font-medium text-sm">{c.name} <span className="font-mono text-xs text-muted-foreground">/products/{c.slug}</span></div>
                <div className="grid gap-2 md:grid-cols-2">
                  <Input
                    placeholder="SEO Title"
                    value={entry.seoTitle || ""}
                    onChange={(e) => patchCat(c.slug, "seoTitle", e.target.value)}
                  />
                  <Input
                    placeholder="SEO Description"
                    value={entry.seoDescription || ""}
                    onChange={(e) => patchCat(c.slug, "seoDescription", e.target.value)}
                  />
                </div>
                <Textarea
                  rows={2}
                  placeholder="Short category intro copy..."
                  value={entry.intro || ""}
                  onChange={(e) => patchCat(c.slug, "intro", e.target.value)}
                />
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">State Pages ({PCD_STATES.length})</h3>
            <p className="text-xs text-muted-foreground">Only mark state pages as indexable once they have genuinely unique local content.</p>
          </div>
          <Button size="sm" onClick={handleSaveStates} disabled={!isAdmin || savingStates}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {savingStates ? "Saving..." : "Save states"}
          </Button>
        </div>
        <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
          {PCD_STATES.map((s) => {
            const entry = states[s.slug] || {};
            return (
              <div key={s.slug} className="space-y-2 rounded-md border p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{s.name} <span className="font-mono text-xs text-muted-foreground">/pcd-pharma-franchise/{s.slug}</span></span>
                  <label className="flex items-center gap-2 text-xs">
                    <Checkbox
                      checked={Boolean(entry.indexable)}
                      onCheckedChange={(v) => patchState(s.slug, "indexable", Boolean(v))}
                    />
                    <span>Indexable (unique content)</span>
                  </label>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <Input
                    placeholder="SEO Title"
                    value={entry.seoTitle || ""}
                    onChange={(e) => patchState(s.slug, "seoTitle", e.target.value)}
                  />
                  <Input
                    placeholder="SEO Description"
                    value={entry.seoDescription || ""}
                    onChange={(e) => patchState(s.slug, "seoDescription", e.target.value)}
                  />
                </div>
                <Textarea
                  rows={2}
                  placeholder="Unique state-specific intro copy..."
                  value={entry.intro || ""}
                  onChange={(e) => patchState(s.slug, "intro", e.target.value)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
