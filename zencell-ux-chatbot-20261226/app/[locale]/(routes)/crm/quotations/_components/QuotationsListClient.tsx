"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { ListFilterBar } from "@/components/shared/ListFilterBar";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { createQuotation } from "@/actions/crm/quotations";

type QuotationSummary = {
  id: string;
  quotation_number: string;
  revision_number: number;
  status: string;
  currency: string;
  grand_total: number;
  valid_until: string | Date | null;
  account: { id: string; name: string } | null;
  convertedOrder: { id: string; order_number: string } | null;
  _count: { lines: number; revisions: number };
};

type AccountOption = { id: string; name: string };

export function QuotationsListClient({
  rows,
  accounts,
  error,
}: {
  rows: QuotationSummary[];
  accounts: AccountOption[];
  error: string | null;
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [accountId, setAccountId] = React.useState("");
  const [currency, setCurrency] = React.useState("INR");
  const [validUntil, setValidUntil] = React.useState("");
  const [terms, setTerms] = React.useState("");
  const [lines, setLines] = React.useState([
    { description: "", quantity: "1", unit: "Boxes", unit_price: "0", discount_pct: "0", tax_pct: "12" },
  ]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status && r.status !== status) return false;
      if (!q) return true;
      return (
        r.quotation_number.toLowerCase().includes(q) ||
        (r.account?.name || "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, status]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const res = await createQuotation({
      accountId: accountId || null,
      currency,
      valid_until: validUntil || null,
      terms: terms || null,
      lines: lines.map((l) => ({
        description: l.description,
        quantity: Number(l.quantity),
        unit: l.unit || null,
        unit_price: Number(l.unit_price),
        discount_pct: Number(l.discount_pct) || 0,
        tax_pct: Number(l.tax_pct) || 0,
      })),
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || "Failed to create quotation");
      toast.error(res.error || "Failed to create quotation");
      return;
    }
    toast.success(`Quotation ${res.data.quotation_number} created.`);
    setOpen(false);
    router.push(`/crm/quotations/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilterBar
          className="flex-1"
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search quotation number or customer..."
          filters={[
            {
              key: "status",
              label: "Status",
              value: status,
              onChange: setStatus,
              options: [
                { label: "Draft", value: "DRAFT" },
                { label: "Sent", value: "SENT" },
                { label: "Accepted", value: "ACCEPTED" },
                { label: "Rejected", value: "REJECTED" },
                { label: "Expired", value: "EXPIRED" },
              ],
            },
          ]}
          onReset={() => {
            setSearch("");
            setStatus("");
          }}
        />
        <div className="flex items-center gap-2">
          <HelpDrawer
            guide={{
              title: "Quotations",
              purpose: "Create versioned quotations with taxes, discounts, validity date, and downloadable PDF.",
              whoUsesIt: "Sales, Managers, and Admins.",
              nextStep: "Once accepted, use Convert to Sales Order (one-time) to create a linked order in Manufacturing.",
            }}
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-10 gap-1.5">
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Quotation
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>New Quotation</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4 text-sm">
                {formError ? (
                  <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
                    {formError}
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <Label className="text-xs">Customer / Account</Label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="">Select account (optional)</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="text-xs">Currency</Label>
                    <Input
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value.toUpperCase().slice(0, 3))}
                      className="mt-1 h-10 font-mono"
                      maxLength={3}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Valid Until</Label>
                    <Input
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="mt-1 h-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Line Items</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setLines((prev) => [
                          ...prev,
                          { description: "", quantity: "1", unit: "Boxes", unit_price: "0", discount_pct: "0", tax_pct: "12" },
                        ])
                      }
                    >
                      Add Line
                    </Button>
                  </div>
                  {lines.map((line, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2 rounded-md border p-2.5 sm:grid-cols-6">
                      <Input
                        className="col-span-2 h-9 sm:col-span-2"
                        placeholder="Product / description *"
                        value={line.description}
                        required
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l)))
                        }
                      />
                      <Input
                        className="h-9"
                        type="number"
                        step="0.001"
                        min="0.001"
                        placeholder="Qty"
                        value={line.quantity}
                        required
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, quantity: e.target.value } : l)))
                        }
                      />
                      <Input
                        className="h-9"
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Rate"
                        value={line.unit_price}
                        required
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, unit_price: e.target.value } : l)))
                        }
                      />
                      <Input
                        className="h-9"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        placeholder="Tax %"
                        value={line.tax_pct}
                        onChange={(e) =>
                          setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, tax_pct: e.target.value } : l)))
                        }
                      />
                      <div className="flex items-center justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={lines.length === 1}
                          onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Remove line"
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <Label className="text-xs">Terms & Conditions</Label>
                  <Textarea value={terms} onChange={(e) => setTerms(e.target.value)} rows={2} className="mt-1" />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Creating..." : "Create Quotation"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <ResponsiveDataList<QuotationSummary>
        rows={filtered}
        getRowKey={(r) => r.id}
        error={error}
        emptyTitle="No quotations yet"
        emptyDescription="Create a quotation manually or convert an opportunity from the Sales Pipeline."
        columns={[
          {
            key: "num",
            header: "Number",
            render: (r) => (
              <Link href={`/crm/quotations/${r.id}`} className="font-mono font-semibold text-primary hover:underline">
                {r.quotation_number}
                <span className="ml-1 text-[11px] font-normal text-muted-foreground">R{r.revision_number}</span>
              </Link>
            ),
          },
          { key: "account", header: "Customer", render: (r) => r.account?.name || "—" },
          {
            key: "total",
            header: "Grand Total",
            render: (r) => `${r.currency} ${Number(r.grand_total).toFixed(2)}`,
          },
          {
            key: "valid",
            header: "Valid Until",
            render: (r) => (r.valid_until ? new Date(r.valid_until).toLocaleDateString("en-IN") : "—"),
          },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
          {
            key: "order",
            header: "Sales Order",
            render: (r) =>
              r.convertedOrder ? (
                <Link href={`/crm/orders/${r.convertedOrder.id}`} className="font-mono text-xs text-primary underline">
                  {r.convertedOrder.order_number}
                </Link>
              ) : (
                "—"
              ),
          },
        ]}
        renderCard={(r) => (
          <div className="space-y-1.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/crm/quotations/${r.id}`} className="font-mono font-semibold text-primary hover:underline">
                {r.quotation_number} (R{r.revision_number})
              </Link>
              <StatusBadge status={r.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              {r.account?.name || "No account"} • {r.currency} {Number(r.grand_total).toFixed(2)}
            </p>
            {r.convertedOrder ? (
              <Link href={`/crm/orders/${r.convertedOrder.id}`} className="font-mono text-xs text-primary underline">
                Order: {r.convertedOrder.order_number}
              </Link>
            ) : null}
          </div>
        )}
      />
    </div>
  );
}
