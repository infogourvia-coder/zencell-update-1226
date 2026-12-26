"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { createUserWithPassword } from "@/actions/admin/users/create-user";
import { STAFF_DEPARTMENTS, STAFF_DEPARTMENT_LABELS, type StaffDepartment } from "@/lib/staff";

const empty = {
  name: "",
  email: "",
  password: "",
  role: "user" as "user" | "manager" | "admin",
  whatsapp_number: "",
  department: "" as StaffDepartment | "",
  designation: "",
  whatsapp_consent: false,
};

export function CreateUserForm() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await createUserWithPassword(form);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(res.updated ? "User existed: password/details updated" : "User created");
      setForm(empty);
      router.refresh();
    } catch {
      toast.error("Failed to save user");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="w-44"
          placeholder="Name"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <Input
          className="w-56"
          type="email"
          placeholder="Email (login ID)"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <Input
          className="w-40"
          type="text"
          autoComplete="off"
          placeholder="Password (min 8)"
          required
          minLength={8}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <select
          aria-label="Role"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value as typeof form.role })}
        >
          <option value="user">User</option>
          <option value="manager">Manager</option>
          <option value="admin">Admin</option>
        </select>
        <select
          aria-label="Department"
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={form.department}
          onChange={(e) => setForm({ ...form, department: e.target.value as StaffDepartment | "" })}
        >
          <option value="">Department (optional)</option>
          {STAFF_DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {STAFF_DEPARTMENT_LABELS[d]}
            </option>
          ))}
        </select>
        <Input
          className="w-40"
          placeholder="Designation"
          value={form.designation}
          onChange={(e) => setForm({ ...form, designation: e.target.value })}
        />
        <Input
          className="w-44"
          placeholder="WhatsApp (+91...)"
          value={form.whatsapp_number}
          onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
        />
        <Button type="submit" disabled={busy}>
          Create user
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="create-user-wa-consent"
          checked={form.whatsapp_consent}
          onCheckedChange={(v) => setForm({ ...form, whatsapp_consent: Boolean(v) })}
        />
        <Label htmlFor="create-user-wa-consent" className="text-xs font-normal text-muted-foreground">
          Consented to receive work messages on WhatsApp
        </Label>
      </div>
    </form>
  );
}
