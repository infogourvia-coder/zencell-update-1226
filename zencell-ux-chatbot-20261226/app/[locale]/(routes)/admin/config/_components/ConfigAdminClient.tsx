"use client";

import * as React from "react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import {
  CONFIG_OPTION_CATEGORIES,
  formatSeriesNumber,
  type NumberSeriesKey,
  type ResetPolicy,
} from "@/lib/number-series-pure";
import { updateNumberSeries } from "@/actions/admin/config/number-series";
import {
  listConfigOptions,
  setConfigOptionActive,
  upsertConfigOption,
} from "@/actions/admin/config/config-options";

type SeriesRow = {
  key: NumberSeriesKey;
  label: string;
  prefix: string;
  resetPolicy: ResetPolicy;
  padding: number;
  currentYear: number | null;
  lastNumber: number;
  isActive: boolean;
};

type OptionRow = {
  id: string;
  category: string;
  code: string;
  label: string;
  description: string | null;
  sortOrder: number;
  isDefault: boolean;
  isSystem: boolean;
  isActive: boolean;
};

export function ConfigAdminClient({
  initialSeries,
  initialCategory,
  initialOptions,
  currentYear,
}: {
  initialSeries: SeriesRow[];
  initialCategory: string;
  initialOptions: OptionRow[];
  currentYear: number;
}) {
  const [series, setSeries] = React.useState<SeriesRow[]>(initialSeries);
  const [savingKey, setSavingKey] = React.useState<string | null>(null);

  const [category, setCategory] = React.useState(initialCategory);
  const [options, setOptions] = React.useState<OptionRow[]>(initialOptions);
  const [loadingOptions, setLoadingOptions] = React.useState(false);
  const [optionsError, setOptionsError] = React.useState<string | null>(null);

  const [code, setCode] = React.useState("");
  const [label, setLabel] = React.useState("");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [savingOption, setSavingOption] = React.useState(false);
  const [optionFormError, setOptionFormError] = React.useState<string | null>(null);

  const loadCategory = async (nextCategory: string) => {
    setCategory(nextCategory);
    setLoadingOptions(true);
    setOptionsError(null);
    const res = await listConfigOptions(nextCategory, { includeInactive: true });
    setLoadingOptions(false);
    if (res.state === "ok") {
      setOptions(res.data as OptionRow[]);
    } else if (res.state === "migrationRequired") {
      setOptions([]);
      setOptionsError("Configuration tables are pending database migration.");
    } else {
      setOptions([]);
      setOptionsError(res.error || "Unable to load options.");
    }
  };

  const handleSaveSeries = async (row: SeriesRow) => {
    setSavingKey(row.key);
    const res = await updateNumberSeries({
      key: row.key,
      prefix: row.prefix,
      resetPolicy: row.resetPolicy,
      padding: row.padding,
      isActive: row.isActive,
    });
    setSavingKey(null);
    if (!res.ok) {
      toast.error(res.error || "Failed to update series.");
      return;
    }
    toast.success(`${row.label} series saved.`);
  };

  const handleAddOption = async (e: React.FormEvent) => {
    e.preventDefault();
    setOptionFormError(null);
    setSavingOption(true);
    const res = await upsertConfigOption({
      category,
      code: code.trim(),
      label: label.trim(),
      sortOrder: Number(sortOrder) || 0,
      isDefault: false,
      isActive: true,
    });
    setSavingOption(false);
    if (!res.ok) {
      setOptionFormError(res.error || "Failed to add option.");
      toast.error(res.error || "Failed to add option.");
      return;
    }
    setCode("");
    setLabel("");
    setSortOrder("0");
    toast.success("Option saved.");
    await loadCategory(category);
  };

  const handleToggleOption = async (opt: OptionRow) => {
    const res = await setConfigOptionActive(opt.id, !opt.isActive);
    if (!res.ok) {
      toast.error(res.error || "Failed to update option.");
      return;
    }
    toast.success(opt.isActive ? "Option deactivated." : "Option reactivated.");
    await loadCategory(category);
  };

  const patchSeries = (key: NumberSeriesKey, patch: Partial<SeriesRow>) => {
    setSeries((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <HelpDrawer
          guide={{
            title: "Configuration & Number Series",
            purpose: "Manage shared dropdown options and concurrency-safe document numbering prefixes.",
            whoUsesIt: "Administrators only.",
            requiredInfo: [
              "For number series: uppercase prefix, padding (2–10 digits), and yearly/continuous reset policy.",
              "For dropdown options: short unique code and clear display label.",
            ],
            howToEdit: [
              "Adjust prefixes or padding and click Save on each row.",
              "Deactivate dropdown options instead of deleting records that are already in use.",
            ],
            nextStep: "Saved prefixes and options are reused automatically across CRM, Procurement, Production, QC, QA, and Dispatch.",
          }}
        />
      </div>

      <Tabs defaultValue="series" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="series">Number Series</TabsTrigger>
          <TabsTrigger value="options">Dropdown Options</TabsTrigger>
        </TabsList>

        <TabsContent value="series" className="mt-4">
          <ResponsiveDataList<SeriesRow>
            rows={series}
            getRowKey={(r) => r.key}
            emptyTitle="No number series configured"
            emptyDescription="Run the Phase 3 migration to seed default prefixes."
            columns={[
              {
                key: "label",
                header: "Document",
                render: (r) => (
                  <div>
                    <div className="font-medium">{r.label}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">{r.key}</div>
                  </div>
                ),
              },
              {
                key: "prefix",
                header: "Prefix",
                render: (r) => (
                  <Input
                    value={r.prefix}
                    onChange={(e) => patchSeries(r.key, { prefix: e.target.value.toUpperCase() })}
                    className="h-9 w-28 font-mono"
                    aria-label={`${r.label} prefix`}
                  />
                ),
              },
              {
                key: "resetPolicy",
                header: "Reset",
                render: (r) => (
                  <select
                    value={r.resetPolicy}
                    onChange={(e) =>
                      patchSeries(r.key, { resetPolicy: e.target.value === "NONE" ? "NONE" : "YEARLY" })
                    }
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    aria-label={`${r.label} reset policy`}
                  >
                    <option value="YEARLY">Yearly</option>
                    <option value="NONE">Never</option>
                  </select>
                ),
              },
              {
                key: "padding",
                header: "Digits",
                render: (r) => (
                  <Input
                    type="number"
                    min={2}
                    max={10}
                    value={r.padding}
                    onChange={(e) => patchSeries(r.key, { padding: Number(e.target.value) || 4 })}
                    className="h-9 w-20"
                    aria-label={`${r.label} digits`}
                  />
                ),
              },
              {
                key: "preview",
                header: "Next Preview",
                render: (r) => (
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatSeriesNumber({
                      prefix: r.prefix || "X",
                      seq: (r.lastNumber || 0) + 1,
                      padding: r.padding || 4,
                      year: currentYear,
                      resetPolicy: r.resetPolicy,
                    })}
                  </span>
                ),
              },
              {
                key: "action",
                header: "",
                render: (r) => (
                  <Button
                    size="sm"
                    disabled={savingKey === r.key}
                    onClick={() => handleSaveSeries(r)}
                  >
                    {savingKey === r.key ? "Saving..." : "Save"}
                  </Button>
                ),
              },
            ]}
            renderCard={(r) => (
              <div className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.label}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Preview:{" "}
                      {formatSeriesNumber({
                        prefix: r.prefix || "X",
                        seq: (r.lastNumber || 0) + 1,
                        padding: r.padding || 4,
                        year: currentYear,
                        resetPolicy: r.resetPolicy,
                      })}
                    </p>
                  </div>
                  <StatusBadge status={r.isActive ? "ACTIVE" : "INACTIVE"} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-[11px]">Prefix</Label>
                    <Input
                      value={r.prefix}
                      onChange={(e) => patchSeries(r.key, { prefix: e.target.value.toUpperCase() })}
                      className="mt-1 h-9 font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Reset</Label>
                    <select
                      value={r.resetPolicy}
                      onChange={(e) =>
                        patchSeries(r.key, { resetPolicy: e.target.value === "NONE" ? "NONE" : "YEARLY" })
                      }
                      className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="YEARLY">Yearly</option>
                      <option value="NONE">Never</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[11px]">Digits</Label>
                    <Input
                      type="number"
                      min={2}
                      max={10}
                      value={r.padding}
                      onChange={(e) => patchSeries(r.key, { padding: Number(e.target.value) || 4 })}
                      className="mt-1 h-9"
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  className="w-full"
                  disabled={savingKey === r.key}
                  onClick={() => handleSaveSeries(r)}
                >
                  {savingKey === r.key ? "Saving..." : "Save"}
                </Button>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="options" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            {CONFIG_OPTION_CATEGORIES.map((c) => (
              <Button
                key={c.key}
                type="button"
                size="sm"
                variant={category === c.key ? "default" : "outline"}
                onClick={() => loadCategory(c.key)}
              >
                {c.label}
              </Button>
            ))}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Add Option</CardTitle>
              <CardDescription>
                Options in use are deactivated rather than deleted to preserve historical records.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddOption} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <Label htmlFor="opt-code" className="text-xs">Code *</Label>
                  <Input
                    id="opt-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. TABLET"
                    className="mt-1 h-10"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="opt-label" className="text-xs">Label *</Label>
                  <Input
                    id="opt-label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Tablet"
                    className="mt-1 h-10"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="opt-order" className="text-xs">Sort Order</Label>
                  <Input
                    id="opt-order"
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="mt-1 h-10"
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={savingOption} className="h-10 w-full">
                    {savingOption ? "Adding..." : "Add Option"}
                  </Button>
                </div>
              </form>
              {optionFormError ? (
                <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                  {optionFormError}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <ResponsiveDataList<OptionRow>
            rows={options}
            getRowKey={(o) => o.id}
            loading={loadingOptions}
            error={optionsError}
            emptyTitle="No options added for this category"
            emptyDescription="Use the form above to add database-backed dropdown options."
            columns={[
              { key: "code", header: "Code", render: (o) => <span className="font-mono text-xs">{o.code}</span> },
              { key: "label", header: "Label", render: (o) => <span className="font-medium">{o.label}</span> },
              { key: "order", header: "Order", render: (o) => o.sortOrder },
              {
                key: "status",
                header: "Status",
                render: (o) => <StatusBadge status={o.isActive ? "ACTIVE" : "INACTIVE"} />,
              },
              {
                key: "action",
                header: "",
                render: (o) => (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={o.isSystem}
                    onClick={() => handleToggleOption(o)}
                  >
                    {o.isActive ? "Deactivate" : "Reactivate"}
                  </Button>
                ),
              },
            ]}
            renderCard={(o) => (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{o.label}</p>
                  <p className="font-mono text-xs text-muted-foreground">{o.code} • Order {o.sortOrder}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={o.isActive ? "ACTIVE" : "INACTIVE"} />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={o.isSystem}
                    onClick={() => handleToggleOption(o)}
                  >
                    {o.isActive ? "Deactivate" : "Reactivate"}
                  </Button>
                </div>
              </div>
            )}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
