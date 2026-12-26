"use client";

import * as React from "react";
import Link from "next/link";
import { ListFilterBar } from "@/components/shared/ListFilterBar";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { StatusBadge } from "@/components/shared/StatusBadge";

type CustomerRow = {
  id: string;
  name: string;
  email: string | null;
  office_phone: string | null;
  billing_city: string | null;
  billing_state: string | null;
  status: string | null;
  gstin: string | null;
};

export function CustomersListClient({
  rows,
  error,
}: {
  rows: CustomerRow[];
  error: string | null;
}) {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (status && (r.status || "").toUpperCase() !== status) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.email || "").toLowerCase().includes(q) ||
        (r.office_phone || "").toLowerCase().includes(q) ||
        (r.gstin || "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, status]);

  return (
    <div className="space-y-3">
      <ListFilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search customer, email, phone, GSTIN..."
        filters={[
          {
            key: "status",
            label: "Status",
            value: status,
            onChange: setStatus,
            options: [
              { label: "Active", value: "ACTIVE" },
              { label: "Inactive", value: "INACTIVE" },
            ],
          },
        ]}
        onReset={() => {
          setSearch("");
          setStatus("");
        }}
      />
      <ResponsiveDataList<CustomerRow>
        rows={filtered}
        getRowKey={(r) => r.id}
        error={error}
        emptyTitle="No customers yet"
        emptyDescription="Accounts with Type set to Customer appear here automatically."
        columns={[
          {
            key: "name",
            header: "Customer",
            render: (r) => (
              <Link href={`/crm/accounts/${r.id}`} className="font-semibold text-primary hover:underline">
                {r.name}
              </Link>
            ),
          },
          { key: "contact", header: "Contact", render: (r) => r.email || r.office_phone || "—" },
          {
            key: "location",
            header: "Location",
            render: (r) => [r.billing_city, r.billing_state].filter(Boolean).join(", ") || "—",
          },
          { key: "gstin", header: "GSTIN", render: (r) => <span className="font-mono text-xs">{r.gstin || "—"}</span> },
          { key: "status", header: "Status", render: (r) => <StatusBadge status={r.status || "INACTIVE"} /> },
        ]}
        renderCard={(r) => (
          <div className="space-y-1.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/crm/accounts/${r.id}`} className="font-semibold text-primary hover:underline">
                {r.name}
              </Link>
              <StatusBadge status={r.status || "INACTIVE"} />
            </div>
            <p className="text-xs text-muted-foreground">{r.email || r.office_phone || "No contact info"}</p>
            <p className="text-xs text-muted-foreground">
              {[r.billing_city, r.billing_state].filter(Boolean).join(", ") || "—"}
              {r.gstin ? ` • ${r.gstin}` : ""}
            </p>
          </div>
        )}
      />
    </div>
  );
}
