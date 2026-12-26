"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertWhatsAppTemplate } from "@/actions/crm/whatsapp-queue";
import {
  DEFAULT_WA_TEMPLATES,
  WA_EVENTS,
  WA_EVENT_LABELS,
  type WaEvent,
  type WaLocale,
} from "@/lib/whatsapp";
import { STAFF_DEPARTMENTS, STAFF_DEPARTMENT_LABELS, type StaffDepartment } from "@/lib/staff";

export function WaTemplatesClient({ initial }: { initial: any[] }) {
  const router = useRouter();
  const [department, setDepartment] = useState<string>("");
  const [event, setEvent] = useState<WaEvent>("new_task");
  const [locale, setLocale] = useState<WaLocale>("hinglish");
  const [body, setBody] = useState<string>(DEFAULT_WA_TEMPLATES.new_task.hinglish);
  const [saving, setSaving] = useState(false);

  const loadTemplate = (dept: string, ev: WaEvent, loc: WaLocale) => {
    const match = initial.find(
      (t) => (t.department ?? "") === dept && t.event === ev && t.locale === loc
    );
    setBody(match?.body ?? DEFAULT_WA_TEMPLATES[ev][loc]);
  };

  const save = async () => {
    setSaving(true);
    try {
      const res = await upsertWhatsAppTemplate({
        department: department ? (department as StaffDepartment) : null,
        event,
        locale,
        body,
      });
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Template saved");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Edit Zencell WhatsApp Message Template</CardTitle>
        <p className="text-xs text-muted-foreground">
          Variables: {"{name}"} {"{task_code}"} {"{order_no}"} {"{product}"} {"{batch}"} {"{department}"} {"{task_title}"} {"{instructions}"} {"{qty}"} {"{stage}"} {"{due}"} {"{status}"} {"{reason}"} {"{link}"}. No prices or customer contact details are ever inserted.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Department</Label>
            <select
              className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                loadTemplate(e.target.value, event, locale);
              }}
            >
              <option value="">All Departments (Default)</option>
              {STAFF_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {STAFF_DEPARTMENT_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Event</Label>
            <select
              className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={event}
              onChange={(e) => {
                const ev = e.target.value as WaEvent;
                setEvent(ev);
                loadTemplate(department, ev, locale);
              }}
            >
              {WA_EVENTS.map((ev) => (
                <option key={ev} value={ev}>
                  {WA_EVENT_LABELS[ev]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Language</Label>
            <select
              className="flex h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={locale}
              onChange={(e) => {
                const loc = e.target.value as WaLocale;
                setLocale(loc);
                loadTemplate(department, event, loc);
              }}
            >
              <option value="hinglish">Hinglish (hinglish)</option>
              <option value="en">English (en)</option>
              <option value="hi">Hindi (hi)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <Label>Message Text</Label>
          <Textarea rows={12} value={body} onChange={(e) => setBody(e.target.value)} />
        </div>

        <Button disabled={saving} onClick={save}>
          {saving ? "Saving..." : "Save template"}
        </Button>
      </CardContent>
    </Card>
  );
}
