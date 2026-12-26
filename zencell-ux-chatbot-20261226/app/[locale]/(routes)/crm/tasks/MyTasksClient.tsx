"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Hand,
  PauseCircle,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  acceptOrderTask,
  approveOrderTask,
  holdOrderTask,
  rejectOrderTask,
  releaseHeldOrderTask,
  startOrderTask,
  submitOrderTaskForApproval,
} from "@/actions/crm/orders/order-tasks";
import {
  APPROVAL_STATUS_BADGE_CLASSES,
  APPROVAL_STATUS_LABELS,
  deriveApprovalStatus,
  deriveExecutionStatus,
  EXECUTION_STATUS_BADGE_CLASSES,
  EXECUTION_STATUS_LABELS,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
} from "@/lib/orders/workflow";
import { STAFF_DEPARTMENTS } from "@/lib/staff";

type FilterTab =
  | "ALL"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "ON_HOLD"
  | "REJECTED"
  | "COMPLETED"
  | "DELAYED";

const TABS: { key: FilterTab; label: string }[] = [
  { key: "ALL", label: "My Tasks" },
  { key: "PENDING_APPROVAL", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "ON_HOLD", label: "On Hold" },
  { key: "REJECTED", label: "Rejected" },
  { key: "COMPLETED", label: "Completed" },
  { key: "DELAYED", label: "Delayed" },
];

export function MyTasksClient({ tasks }: { tasks: any[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [activeAction, setActiveAction] = useState<{
    taskId: string;
    kind: "COMPLETE" | "HOLD" | "REJECT" | "APPROVE";
  } | null>(null);
  const [reasonNote, setReasonNote] = useState("");

  const now = Date.now();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      const exec = deriveExecutionStatus(t);
      const appr = deriveApprovalStatus(t);
      const isDelayed =
        t.due_at && appr !== "APPROVED" && new Date(t.due_at).getTime() < now;

      if (deptFilter !== "ALL" && t.department !== deptFilter) return false;
      if (tab === "PENDING_APPROVAL" && appr !== "PENDING") return false;
      if (tab === "APPROVED" && appr !== "APPROVED") return false;
      if (tab === "ON_HOLD" && appr !== "ON_HOLD") return false;
      if (tab === "REJECTED" && appr !== "REJECTED") return false;
      if (tab === "COMPLETED" && exec !== "COMPLETED") return false;
      if (tab === "DELAYED" && !isDelayed) return false;

      if (q) {
        const hay = [
          t.task_code,
          t.title,
          t.order?.order_number,
          t.batch?.batch_number,
          t.product_summary,
          t.department,
          t.assignee?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, tab, search, deptFilter, now]);

  const runAction = async (
    taskId: string,
    fn: () => Promise<any>,
    successMsg: string
  ) => {
    setBusyId(taskId);
    try {
      const res = await fn();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(successMsg);
      setActiveAction(null);
      setReasonNote("");
      router.refresh();
    } catch {
      toast.error("Could not update task. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Friendly Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button
            key={t.key}
            type="button"
            size="sm"
            variant={tab === t.key ? "default" : "outline"}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {/* Search & Department Filter */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search order, product, batch, task ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="h-9 rounded-md border bg-background px-3 text-sm"
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          aria-label="Filter by department"
        >
          <option value="ALL">All Departments</option>
          {STAFF_DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No matching tasks in this view.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((task) => {
            const exec = deriveExecutionStatus(task);
            const appr = deriveApprovalStatus(task);
            const isOverdue =
              task.due_at &&
              appr !== "APPROVED" &&
              new Date(task.due_at).getTime() < now;
            const busy = busyId === task.id;
            const instructions =
              task.instructions ||
              STAGE_INSTRUCTIONS[task.stage]?.en ||
              "Complete this stage and submit for approval.";
            const isModalOpen = activeAction?.taskId === task.id;

            return (
              <Card
                key={task.id}
                className={
                  appr === "ON_HOLD"
                    ? "border-red-300"
                    : isOverdue
                    ? "border-amber-400"
                    : ""
                }
              >
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/crm/orders/${task.orderId}`}
                          className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
                        >
                          {task.order?.order_number || task.order_number_snapshot || "Order"}
                        </Link>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {task.task_code || `TSK-${String(task.id).slice(0, 8).toUpperCase()}`}
                        </span>
                      </div>
                      <h3 className="text-base font-bold leading-tight">
                        {STAGE_LABELS[task.stage] ?? task.stage}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {task.product_summary || "See order details"}
                        {task.quantity != null
                          ? ` · Qty: ${Number(task.quantity)}${task.unit ? ` ${task.unit}` : ""}`
                          : ""}
                      </p>
                    </div>
                    <Badge variant="outline">{task.department}</Badge>
                  </div>

                  {/* Separate Execution + Approval Badges */}
                  <div className="flex flex-wrap gap-1.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        EXECUTION_STATUS_BADGE_CLASSES[exec] ?? ""
                      }`}
                    >
                      Work: {EXECUTION_STATUS_LABELS[exec]}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        APPROVAL_STATUS_BADGE_CLASSES[appr] ?? ""
                      }`}
                    >
                      Approval: {APPROVAL_STATUS_LABELS[appr]}
                    </span>
                    {isOverdue ? <Badge variant="destructive">Delayed</Badge> : null}
                  </div>

                  <p className="rounded-md bg-muted/40 p-2.5 text-xs leading-relaxed text-foreground">
                    {instructions}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span>Assigned: {task.assignee?.name || task.assignee?.email || "Unassigned"}</span>
                    {task.batch?.batch_number ? <span>Batch: {task.batch.batch_number}</span> : null}
                    {task.due_at ? (
                      <span className={isOverdue ? "font-semibold text-red-700" : ""}>
                        Due: {new Date(task.due_at).toLocaleString("en-IN")}
                      </span>
                    ) : null}
                  </div>

                  {task.hold_reason ? (
                    <p className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
                      <strong>Hold Reason:</strong> {task.hold_reason}
                    </p>
                  ) : null}
                  {task.rejection_reason ? (
                    <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                      <strong>Rejected:</strong> {task.rejection_reason}
                    </p>
                  ) : null}

                  {/* Employee Execution Buttons */}
                  {appr !== "APPROVED" ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || exec === "ACCEPTED" || exec === "COMPLETED" || appr === "ON_HOLD"}
                        onClick={() =>
                          runAction(task.id, () => acceptOrderTask(task.id), "Task accepted")
                        }
                      >
                        <Hand className="mr-1.5 h-3.5 w-3.5" />
                        Accept Task
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy || exec === "IN_PROGRESS" || exec === "COMPLETED" || appr === "ON_HOLD"}
                        onClick={() =>
                          runAction(task.id, () => startOrderTask(task.id), "Work started")
                        }
                      >
                        <Play className="mr-1.5 h-3.5 w-3.5" />
                        Start Work
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="bg-indigo-600 text-white hover:bg-indigo-700"
                        disabled={busy || exec === "COMPLETED" || appr === "ON_HOLD"}
                        onClick={() => {
                          setActiveAction({ taskId: task.id, kind: "COMPLETE" });
                          setReasonNote("");
                        }}
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        Mark Completed
                      </Button>

                      {/* Authorized Approver Controls */}
                      {task.can_approve && appr !== "ON_HOLD" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            disabled={busy}
                            onClick={() => {
                              setActiveAction({ taskId: task.id, kind: "APPROVE" });
                              setReasonNote("");
                            }}
                          >
                            <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={busy}
                            onClick={() => {
                              setActiveAction({ taskId: task.id, kind: "REJECT" });
                              setReasonNote("");
                            }}
                          >
                            <XCircle className="mr-1.5 h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </>
                      ) : null}

                      {appr === "ON_HOLD" && task.can_approve ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              task.id,
                              () => releaseHeldOrderTask({ taskId: task.id }),
                              "Hold released"
                            )
                          }
                        >
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                          Release Hold
                        </Button>
                      ) : appr !== "ON_HOLD" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="text-red-700 border-red-200 hover:bg-red-50"
                          disabled={busy}
                          onClick={() => {
                            setActiveAction({ taskId: task.id, kind: "HOLD" });
                            setReasonNote("");
                          }}
                        >
                          <PauseCircle className="mr-1.5 h-3.5 w-3.5" />
                          Put on Hold
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Inline Action Reason / Remarks Box */}
                  {isModalOpen && activeAction ? (
                    <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                      <Textarea
                        rows={2}
                        placeholder={
                          activeAction.kind === "HOLD"
                            ? "Mandatory hold reason..."
                            : activeAction.kind === "REJECT"
                            ? "Mandatory rejection reason (triggers rework task)..."
                            : activeAction.kind === "APPROVE"
                            ? "Approval remarks (optional)..."
                            : "Completion notes / evidence summary..."
                        }
                        value={reasonNote}
                        onChange={(e) => setReasonNote(e.target.value)}
                        disabled={busy}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={
                            busy ||
                            ((activeAction.kind === "HOLD" || activeAction.kind === "REJECT") &&
                              !reasonNote.trim())
                          }
                          onClick={() => {
                            if (activeAction.kind === "COMPLETE") {
                              runAction(
                                task.id,
                                () =>
                                  submitOrderTaskForApproval({
                                    taskId: task.id,
                                    completionNotes: reasonNote,
                                  }),
                                "Submitted for approval"
                              );
                            } else if (activeAction.kind === "APPROVE") {
                              runAction(
                                task.id,
                                () => approveOrderTask({ taskId: task.id, remarks: reasonNote }),
                                "Task approved & next stage checked"
                              );
                            } else if (activeAction.kind === "REJECT") {
                              runAction(
                                task.id,
                                () => rejectOrderTask({ taskId: task.id, reason: reasonNote }),
                                "Task rejected & rework task created"
                              );
                            } else {
                              runAction(
                                task.id,
                                () => holdOrderTask({ taskId: task.id, reason: reasonNote }),
                                "Task placed on hold"
                              );
                            }
                          }}
                        >
                          Confirm
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() => setActiveAction(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
