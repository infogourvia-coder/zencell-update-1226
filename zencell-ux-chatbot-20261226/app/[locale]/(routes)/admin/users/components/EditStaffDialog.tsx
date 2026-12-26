"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateStaffDetails } from "@/actions/admin/users/update-staff";
import { STAFF_DEPARTMENTS, STAFF_DEPARTMENT_LABELS, type StaffDepartment } from "@/lib/staff";
import type { AdminUser } from "../table-data/schema";

type EditStaffDialogProps = {
  user: AdminUser;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  managerOptions?: { id: string; label: string }[];
};

export function EditStaffDialog({
  user,
  open,
  onOpenChange,
  managerOptions = [],
}: EditStaffDialogProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(user.name ?? "");
  const [department, setDepartment] = useState<string>(user.department ?? "");
  const [designation, setDesignation] = useState(user.designation ?? "");
  const [whatsappNumber, setWhatsappNumber] = useState(user.whatsapp_number ?? "");
  const [reportsTo, setReportsTo] = useState(user.reports_to ?? "");
  const [active, setActive] = useState(user.active ?? user.userStatus === "ACTIVE");
  const [whatsappConsent, setWhatsappConsent] = useState(Boolean(user.whatsapp_consent));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateStaffDetails({
        userId: user.id,
        name,
        department: department ? (department as StaffDepartment) : null,
        designation: designation || null,
        whatsapp_number: whatsappNumber || null,
        reports_to: reportsTo || null,
        active,
        whatsapp_consent: whatsappConsent,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Staff details updated");
      onOpenChange(false);
      router.refresh();
    } catch {
      toast.error("Failed to update staff details");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit staff details</DialogTitle>
          <DialogDescription>
            Update department, designation, WhatsApp number, and work-message consent for {user.email}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4 py-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`staff-name-${user.id}`}>Full name</Label>
              <Input
                id={`staff-name-${user.id}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`staff-dept-${user.id}`}>Department</Label>
              <select
                id={`staff-dept-${user.id}`}
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                disabled={saving}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Not assigned</option>
                {STAFF_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {STAFF_DEPARTMENT_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`staff-desig-${user.id}`}>Designation</Label>
              <Input
                id={`staff-desig-${user.id}`}
                placeholder="e.g. QC Officer"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`staff-wa-${user.id}`}>WhatsApp number</Label>
              <Input
                id={`staff-wa-${user.id}`}
                placeholder="+919876543210"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                disabled={saving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`staff-mgr-${user.id}`}>Reports to</Label>
              <select
                id={`staff-mgr-${user.id}`}
                value={reportsTo}
                onChange={(e) => setReportsTo(e.target.value)}
                disabled={saving}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {managerOptions
                  .filter((m) => m.id !== user.id)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 rounded-md border p-3">
            <div className="flex items-start gap-2.5">
              <Checkbox
                id={`staff-consent-${user.id}`}
                checked={whatsappConsent}
                onCheckedChange={(v) => setWhatsappConsent(Boolean(v))}
                disabled={saving}
              />
              <Label htmlFor={`staff-consent-${user.id}`} className="text-sm font-normal leading-snug">
                Staff consented to receive work task messages on WhatsApp.
              </Label>
            </div>
            <div className="flex items-start gap-2.5">
              <Checkbox
                id={`staff-active-${user.id}`}
                checked={active}
                onCheckedChange={(v) => setActive(Boolean(v))}
                disabled={saving}
              />
              <Label htmlFor={`staff-active-${user.id}`} className="text-sm font-normal leading-snug">
                Active (uncheck to deactivate and sign out active sessions).
              </Label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
