"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import moment from "moment";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ENQUIRY_SOURCE_LABELS, ENQUIRY_TYPE_LABELS } from "@/lib/enquiries";

type Row = {
  id: string;
  ref_id: string;
  type: keyof typeof ENQUIRY_TYPE_LABELS;
  source: keyof typeof ENQUIRY_SOURCE_LABELS;
  stage: string;
  status: string;
  name: string;
  firm_name?: string | null;
  company?: string | null;
  mobile?: string | null;
  email?: string | null;
  state?: string | null;
  district?: string | null;
  utm_campaign?: string | null;
  utm_term?: string | null;
  landing_page?: string | null;
  referrer?: string | null;
  product_category?: string | null;
  products_interest?: string | null;
  notes?: Array<{ body: string; createdAt?: string | Date }>;
  createdAt: string | Date;
  assigned_to_user?: { name?: string | null } | null;
};

export function EnquiriesView({
  data,
  initialType,
  initialSource,
}: {
  data: Row[];
  initialType?: string;
  initialSource?: string;
}) {
  const [q, setQ] = useState("");
  const [type, setType] = useState(() =>
    initialType && Object.prototype.hasOwnProperty.call(ENQUIRY_TYPE_LABELS, initialType)
      ? initialType
      : "all"
  );
  const [source, setSource] = useState(() =>
    initialSource && Object.prototype.hasOwnProperty.call(ENQUIRY_SOURCE_LABELS, initialSource)
      ? initialSource
      : "all"
  );
  const [stage, setStage] = useState("all");

  const stages = useMemo(() => {
    const s = new Set<string>();
    data.forEach((r) => r.stage && s.add(r.stage));
    return Array.from(s).sort();
  }, [data]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.filter((r) => {
      if (type !== "all" && r.type !== type) return false;
      if (source !== "all" && r.source !== source) return false;
      if (stage !== "all" && r.stage !== stage) return false;
      if (!needle) return true;
      const hay = [r.ref_id, r.name, r.firm_name, r.company, r.email, r.mobile, r.state, r.district, r.utm_campaign, r.utm_term]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [data, q, type, source, stage]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <CardTitle>All enquiries</CardTitle>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{filtered.length} shown</span>
            <Button asChild size="sm" variant="outline">
              <a href="/api/crm/enquiries/export" download>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export CSV
              </a>
            </Button>
          </div>
        </div>
        <div className="grid gap-2 pt-2 md:grid-cols-4">
          <Input placeholder="Search ref, name, phone, email..." value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={type} onValueChange={setType}>
            <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              {Object.entries(ENQUIRY_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger><SelectValue placeholder="Source" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All sources</SelectItem>
              {Object.entries(ENQUIRY_SOURCE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger><SelectValue placeholder="Stage" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              {stages.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ref</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Name / Firm</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Source page</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Notes</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow><TableCell colSpan={12} className="text-center text-muted-foreground">No enquiries found.</TableCell></TableRow>
              ) : filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">
                    <Link className="hover:underline" href={`/crm/enquiries/${r.id}`}>{r.ref_id}</Link>
                  </TableCell>
                  <TableCell>{moment(r.createdAt).format("YY-MM-DD HH:mm")}</TableCell>
                  <TableCell><Badge variant="secondary">{ENQUIRY_TYPE_LABELS[r.type] ?? r.type}</Badge></TableCell>
                  <TableCell>
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs text-muted-foreground">{r.firm_name || r.company || "—"}</div>
                  </TableCell>
                  <TableCell>
                    <div>{r.mobile || "—"}</div>
                    <div className="text-xs text-muted-foreground">{r.email || ""}</div>
                  </TableCell>
                  <TableCell>{[r.district, r.state].filter(Boolean).join(", ") || "—"}</TableCell>
                  <TableCell className="max-w-[160px] truncate text-xs" title={r.landing_page || r.referrer || ""}>
                    {r.landing_page || r.referrer || "—"}
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-xs" title={r.products_interest || r.product_category || ""}>
                    {r.products_interest || r.product_category || "—"}
                  </TableCell>
                  <TableCell><Badge variant="outline">{r.status || r.stage}</Badge></TableCell>
                  <TableCell className="max-w-[180px] truncate text-xs text-muted-foreground" title={r.notes?.[0]?.body || ""}>
                    {r.notes?.[0]?.body || "—"}
                  </TableCell>
                  <TableCell>{r.assigned_to_user?.name || "Unassigned"}</TableCell>
                  <TableCell>{ENQUIRY_SOURCE_LABELS[r.source] ?? r.source}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
