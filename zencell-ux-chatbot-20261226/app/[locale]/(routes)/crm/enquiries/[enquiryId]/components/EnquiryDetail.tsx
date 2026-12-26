"use client";

import { useState } from "react";
import Link from "next/link";
import moment from "moment";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateEnquiry } from "@/actions/crm/enquiries/update-enquiry";
import { addEnquiryNote } from "@/actions/crm/enquiries/add-enquiry-note";
import { createOrderFromEnquiry } from "@/actions/crm/orders/create-order-from-enquiry";
import {
  CUSTOMER_VISIBLE_STATUS_LABELS,
  ENQUIRY_SOURCE_LABELS,
  ENQUIRY_TYPE_LABELS,
} from "@/lib/enquiries";

type Stage = { id: string; name: string; order: number; is_active: boolean };
type User = { id: string; name?: string | null; email?: string | null };
type Enquiry = any;

export function EnquiryDetail({
  enquiry,
  stages,
  users,
}: {
  enquiry: Enquiry;
  stages: Stage[];
  users: User[];
}) {
  const router = useRouter();
  const [stage, setStage] = useState(enquiry.stage || "");
  const [owner, setOwner] = useState(enquiry.assigned_to || "none");
  const [visibleStatus, setVisibleStatus] = useState(enquiry.customer_visible_status || "RECEIVED");
  const [visibleMessage, setVisibleMessage] = useState(enquiry.customer_visible_message || "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [orderOpen, setOrderOpen] = useState(false);
  const [orderNo, setOrderNo] = useState(
    `ORD-${enquiry.ref_id || String(enquiry.id || "").slice(0, 8).toUpperCase()}`
  );
  const [productName, setProductName] = useState(enquiry.products_interest || enquiry.product_category || "");
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("Boxes");
  const [orderValue, setOrderValue] = useState("");
  const [creatingOrder, setCreatingOrder] = useState(false);

  const save = async (patch: Record<string, unknown>, okMsg: string) => {
    setSaving(true);
    const res = await updateEnquiry({ id: enquiry.id, ...patch });
    setSaving(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success(okMsg);
    router.refresh();
  };

  const submitNote = async () => {
    if (!note.trim()) return;
    setSaving(true);
    const res = await addEnquiryNote({ enquiryId: enquiry.id, body: note.trim(), isInternal: true });
    setSaving(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    setNote("");
    toast.success("Note added");
    router.refresh();
  };

  const handleCreateOrder = async () => {
    setCreatingOrder(true);
    const res = await createOrderFromEnquiry({
      enquiryId: enquiry.id,
      order_number: orderNo.trim(),
      product_name: productName.trim(),
      quantity: Number(quantity),
      unit: unit.trim() || undefined,
      order_value: orderValue.trim() ? Number(orderValue) : undefined,
      confirm_immediately: true,
    });
    setCreatingOrder(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success(`Order ${(res as any).orderNumber} created`);
    setOrderOpen(false);
    router.push(`/crm/orders/${(res as any).orderId}`);
  };

  const trackingUrl = `/track/${enquiry.tracking_token}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Dialog open={orderOpen} onOpenChange={setOrderOpen}>
          <DialogTrigger asChild>
            <Button size="sm">Create Order from Enquiry</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Order from {enquiry.ref_id}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <div>
                <Label>Order Number</Label>
                <Input value={orderNo} onChange={(e) => setOrderNo(e.target.value)} />
              </div>
              <div>
                <Label>Product Name</Label>
                <Input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="e.g. Paracetamol 650mg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Quantity</Label>
                  <Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                </div>
                <div>
                  <Label>Unit</Label>
                  <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Boxes / Strips" />
                </div>
              </div>
              <div>
                <Label>Order Value (INR ₹, optional)</Label>
                <Input type="number" min="0" value={orderValue} onChange={(e) => setOrderValue(e.target.value)} placeholder="0" />
              </div>
              <p className="text-xs text-muted-foreground">
                Creates the order and starts Phase 7 RM/PM production tasks immediately.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setOrderOpen(false)}>Cancel</Button>
                <Button disabled={creatingOrder || !orderNo.trim() || !productName.trim()} onClick={handleCreateOrder}>
                  {creatingOrder ? "Creating..." : "Create & Confirm Order"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <CardTitle className="text-lg">Enquiry details</CardTitle>
              <div className="flex gap-2">
                <Badge variant="secondary">{ENQUIRY_TYPE_LABELS[enquiry.type as keyof typeof ENQUIRY_TYPE_LABELS] ?? enquiry.type}</Badge>
                <Badge>{enquiry.status}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2 text-sm">
            <Field label="Ref ID" value={enquiry.ref_id} />
            <Field label="Source" value={ENQUIRY_SOURCE_LABELS[enquiry.source as keyof typeof ENQUIRY_SOURCE_LABELS] ?? enquiry.source} />
            <Field label="Name" value={enquiry.name} />
            <Field label="Firm / Company" value={enquiry.firm_name || enquiry.company || "—"} />
            <Field label="Mobile" value={enquiry.mobile || "—"} />
            <Field label="Email" value={enquiry.email || "—"} />
            <Field label="State" value={enquiry.state || "—"} />
            <Field label="District" value={enquiry.district || "—"} />
            <Field label="Pincode" value={enquiry.pincode || "—"} />
            <Field label="Territory wanted" value={enquiry.territory_wanted || "—"} />
            <Field label="Product category" value={enquiry.product_category || "—"} />
            <Field label="Products of interest" value={enquiry.products_interest || "—"} />
            <Field label="Quantity" value={enquiry.quantity || enquiry.expected_monthly_qty || "—"} />
            <Field label="Timeline" value={enquiry.timeline || "—"} />
            <Field label="Created" value={moment(enquiry.createdAt).format("YYYY-MM-DD HH:mm")} />
            <Field label="Tracking link" value={<Link className="text-primary underline" href={trackingUrl} target="_blank">{trackingUrl}</Link>} />
            <div className="md:col-span-2">
              <div className="text-muted-foreground text-xs mb-1">Message / requirements</div>
              <div className="whitespace-pre-wrap rounded-md border p-3 bg-muted/20">{enquiry.message || enquiry.products_interest || "—"}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Pipeline & ownership</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Stage</div>
              <div className="flex gap-2">
                <Select value={stage} onValueChange={setStage}>
                  <SelectTrigger><SelectValue placeholder="Select stage" /></SelectTrigger>
                  <SelectContent>
                    {stages.filter((s) => s.is_active).map((s) => <SelectItem key={s.id} value={s.name}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button disabled={saving || !stage || stage === enquiry.stage} onClick={() => save({ stage, status: stage.toLowerCase().includes("lost") ? "LOST" : stage.toLowerCase().includes("won") || stage.toLowerCase().includes("order placed") ? "WON" : "IN_PROGRESS" }, "Stage updated")}>Save</Button>
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Owner</div>
              <div className="flex gap-2">
                <Select value={owner} onValueChange={setOwner}>
                  <SelectTrigger><SelectValue placeholder="Assign owner" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name || u.email || u.id}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button disabled={saving} onClick={() => save({ assigned_to: owner === "none" ? null : owner }, "Owner updated")}>Save</Button>
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Customer-visible status</div>
              <Select value={visibleStatus} onValueChange={setVisibleStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CUSTOMER_VISIBLE_STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Customer-visible message</div>
              <Textarea value={visibleMessage} onChange={(e) => setVisibleMessage(e.target.value)} rows={4} placeholder="Optional message shown on tracking page" />
              <div className="mt-2 flex justify-end">
                <Button disabled={saving} onClick={() => save({ customer_visible_status: visibleStatus, customer_visible_message: visibleMessage || null }, "Tracking status updated")}>Update tracking</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-lg">Duplicate matches</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {(enquiry.duplicates || []).length === 0 ? (
              <div className="text-muted-foreground">No obvious duplicates found by mobile/email.</div>
            ) : (enquiry.duplicates || []).map((d: any) => (
              <div key={`${d.kind}-${d.id}`} className="flex items-center justify-between rounded-md border p-2">
                <div>
                  <div className="font-medium">{d.label}</div>
                  <div className="text-xs text-muted-foreground">{d.kind} • {d.email || "—"} • {d.mobile || "—"}</div>
                </div>
                <Link className="text-primary underline text-xs" href={d.kind === "lead" ? `/crm/leads/${d.id}` : d.kind === "account" ? `/crm/accounts/${d.id}` : `/crm/contacts/${d.id}`}>Open</Link>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Linked records</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Linked label="Lead" value={enquiry.lead ? `${enquiry.lead.firstName ?? ""} ${enquiry.lead.lastName ?? ""}`.trim() : null} href={enquiry.lead ? `/crm/leads/${enquiry.lead.id}` : null} />
            <Linked label="Account" value={enquiry.account?.name ?? null} href={enquiry.account ? `/crm/accounts/${enquiry.account.id}` : null} />
            <Linked label="Contact" value={enquiry.contact ? `${enquiry.contact.first_name ?? ""} ${enquiry.contact.last_name ?? ""}`.trim() : null} href={enquiry.contact ? `/crm/contacts/${enquiry.contact.id}` : null} />
            <Linked label="Opportunity" value={enquiry.opportunity?.name ?? null} href={enquiry.opportunity ? `/crm/opportunities/${enquiry.opportunity.id}` : null} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Attribution</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 text-sm">
          <Field label="Source" value={ENQUIRY_SOURCE_LABELS[enquiry.source as keyof typeof ENQUIRY_SOURCE_LABELS] ?? enquiry.source} />
          <Field label="UTM source" value={enquiry.utm_source || "—"} />
          <Field label="UTM medium" value={enquiry.utm_medium || "—"} />
          <Field label="UTM campaign" value={enquiry.utm_campaign || "—"} />
          <Field label="Keyword / UTM term" value={enquiry.utm_term || "—"} />
          <Field label="UTM content" value={enquiry.utm_content || "—"} />
          <Field label="GCLID" value={enquiry.gclid || "—"} />
          <Field label="FBCLID" value={enquiry.fbclid || "—"} />
          <Field label="Landing page" value={enquiry.landing_page ? <span className="break-all">{enquiry.landing_page}</span> : "—"} />
          <Field label="Referrer" value={enquiry.referrer ? <span className="break-all">{enquiry.referrer}</span> : "—"} />
          <div className="md:col-span-2">
            <Field label="User agent" value={enquiry.user_agent ? <span className="break-all text-xs font-normal text-muted-foreground">{enquiry.user_agent}</span> : "—"} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Notes</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Add internal note..." />
            <Button className="self-end" disabled={saving || !note.trim()} onClick={submitNote}>Add note</Button>
          </div>
          <div className="space-y-2">
            {(enquiry.notes || []).length === 0 ? <div className="text-sm text-muted-foreground">No notes yet.</div> : enquiry.notes.map((n: any) => (
              <div key={n.id} className="rounded-md border p-3 text-sm">
                <div className="flex justify-between gap-2 text-xs text-muted-foreground mb-1">
                  <span>{n.author_name || "User"} {n.is_internal ? "(internal)" : ""}</span>
                  <span>{moment(n.createdAt).format("YYYY-MM-DD HH:mm")}</span>
                </div>
                <div className="whitespace-pre-wrap">{n.body}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="font-medium break-words">{value ?? "—"}</div>
    </div>
  );
}

function Linked({ label, value, href }: { label: string; value: string | null; href: string | null }) {
  return (
    <div className="flex items-center justify-between rounded-md border p-2">
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="font-medium">{value || "Not linked"}</div>
      </div>
      {href ? <Link className="text-primary underline text-xs" href={href}>Open</Link> : null}
    </div>
  );
}
