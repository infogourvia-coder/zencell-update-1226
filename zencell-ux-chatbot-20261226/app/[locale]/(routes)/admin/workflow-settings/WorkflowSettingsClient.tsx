"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  seedDefaultWorkflowRules,
  upsertWorkflowRule,
} from "@/actions/crm/orders/workflow-rules";
import { STAGE_LABELS } from "@/lib/orders/workflow";
import { STAFF_DEPARTMENTS, STAFF_DEPARTMENT_LABELS } from "@/lib/staff";

type Props = {
  initialRules: any[];
  staff: { id: string; label: string }[];
};

export function WorkflowSettingsClient({ initialRules, staff }: Props) {
  const router = useRouter();
  const [rules, setRules] = useState(initialRules);
  const [savingStage, setSavingStage] = useState<string | null>(null);

  const patch = (stage: string, updates: Record<string, unknown>) => {
    setRules((prev) =>
      prev.map((r) => (r.stage === stage ? { ...r, ...updates } : r))
    );
  };

  const saveRule = async (r: any) => {
    setSavingStage(r.stage);
    try {
      const res = await upsertWorkflowRule({
        stage: r.stage,
        department: r.department,
        default_assignee_id: r.default_assignee_id || null,
        backup_assignee_id: r.backup_assignee_id || null,
        due_hours: Number(r.due_hours) || 24,
        parallel_group: r.parallel_group || null,
        sort_order: Number(r.sort_order) || 0,
        is_active: r.is_active !== false,
      });
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Saved ${STAGE_LABELS[r.stage] ?? r.stage}`);
      router.refresh();
    } catch {
      toast.error("Failed to save rule");
    } finally {
      setSavingStage(null);
    }
  };

  const seedDefaults = async () => {
    setSavingStage("__seed__");
    try {
      const res = await seedDefaultWorkflowRules();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Default workflow rules saved");
      router.refresh();
    } finally {
      setSavingStage(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">
          Stage → Department → Default Person → Due Time
        </CardTitle>
        <Button
          size="sm"
          variant="outline"
          disabled={savingStage !== null}
          onClick={seedDefaults}
        >
          Seed default workflow
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/30 text-left">
              <th className="p-2">Stage</th>
              <th className="p-2">Department</th>
              <th className="p-2">Default Person</th>
              <th className="p-2">Backup Person</th>
              <th className="p-2">Due (hours)</th>
              <th className="p-2">Parallel Group</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.stage} className="border-b">
                <td className="p-2 font-medium whitespace-nowrap">
                  {STAGE_LABELS[r.stage] ?? r.stage}
                </td>
                <td className="p-2">
                  <select
                    className="h-9 rounded-md border bg-background px-2 text-xs"
                    value={r.department}
                    onChange={(e) => patch(r.stage, { department: e.target.value })}
                  >
                    {STAFF_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {STAFF_DEPARTMENT_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2">
                  <select
                    className="h-9 rounded-md border bg-background px-2 text-xs"
                    value={r.default_assignee_id ?? ""}
                    onChange={(e) =>
                      patch(r.stage, { default_assignee_id: e.target.value || null })
                    }
                  >
                    <option value="">Unassigned</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2">
                  <select
                    className="h-9 rounded-md border bg-background px-2 text-xs"
                    value={r.backup_assignee_id ?? ""}
                    onChange={(e) =>
                      patch(r.stage, { backup_assignee_id: e.target.value || null })
                    }
                  >
                    <option value="">None</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-2 w-24">
                  <Input
                    type="number"
                    min={1}
                    max={720}
                    value={r.due_hours}
                    onChange={(e) => patch(r.stage, { due_hours: e.target.value })}
                  />
                </td>
                <td className="p-2 w-28">
                  <Input
                    value={r.parallel_group ?? ""}
                    placeholder="e.g. RM_PM"
                    onChange={(e) =>
                      patch(r.stage, { parallel_group: e.target.value })
                    }
                  />
                </td>
                <td className="p-2">
                  <Button
                    size="sm"
                    disabled={savingStage === r.stage}
                    onClick={() => saveRule(r)}
                  >
                    {savingStage === r.stage ? "Saving..." : "Save"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
