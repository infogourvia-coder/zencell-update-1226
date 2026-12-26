"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createOrder } from "@/actions/crm/orders/create-order";

export function NewOrderDialog({ disabled = false }: { disabled?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [orderNumber, setOrderNumber] = useState("");
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("boxes");
  const [expectedDate, setExpectedDate] = useState("");
  const [remarks, setRemarks] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createOrder({
        order_number: orderNumber.trim(),
        status: "DRAFT",
        expected_dispatch_date: expectedDate || null,
        remarks: remarks || null,
        items: productName.trim()
          ? [
              {
                product_name: productName.trim(),
                quantity: Number(quantity) || 1,
                unit: unit.trim() || null,
              },
            ]
          : [],
      });
      if (!res.success) {
        toast.error(res.error || "Could not create order");
        return;
      }
      toast.success(`Order ${res.data.order_number} created`);
      setOpen(false);
      setOrderNumber("");
      setProductName("");
      setQuantity("100");
      setRemarks("");
      router.push(`/crm/orders/${res.data.id}`);
      router.refresh();
    } catch {
      toast.error("Failed to create order");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
      <DialogTrigger asChild>
        <Button type="button" disabled={disabled} size="sm">
          <Plus className="mr-2 h-4 w-4" />
          New Order
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Order</DialogTitle>
          <DialogDescription>
            Save as draft, then press Confirm Order to start RM &amp; PM tasks.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="new-order-no">Order / PO number</Label>
            <Input
              id="new-order-no"
              placeholder="PO-2026-001"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-order-product">Product name</Label>
            <Input
              id="new-order-product"
              placeholder="Paracetamol 650mg Tablets"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="new-order-qty">Quantity</Label>
              <Input
                id="new-order-qty"
                type="number"
                min="1"
                step="any"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={busy}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new-order-unit">Unit</Label>
              <Input
                id="new-order-unit"
                placeholder="boxes / strips"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                disabled={busy}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-order-date">Target dispatch date</Label>
            <Input
              id="new-order-date"
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-order-remarks">Notes (optional)</Label>
            <Textarea
              id="new-order-remarks"
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              disabled={busy}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating..." : "Create order"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
