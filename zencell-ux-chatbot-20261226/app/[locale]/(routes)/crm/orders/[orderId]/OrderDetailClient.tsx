"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  MessageSquare,
  PauseCircle,
  Play,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { confirmOrder } from "@/actions/crm/orders/confirm-order";
import {
  acceptOrderTask,
  approveOrderTask,
  assignOrderTask,
  holdOrderTask,
  rejectOrderTask,
  startOrderTask,
  submitOrderTaskForApproval,
} from "@/actions/crm/orders/order-tasks";
import {
  createDispatchForOrder,
  putOrderOnQcHold,
  releaseOrderFromQa,
} from "@/actions/crm/orders/qa-and-dispatch";
import { generateTaskUpdateLink } from "@/actions/crm/orders/staff-links";
import { queueWhatsAppForTask } from "@/actions/crm/whatsapp-queue";
import {
  APPROVAL_STATUS_BADGE_CLASSES,
  APPROVAL_STATUS_LABELS,
  deriveApprovalStatus,
  deriveExecutionStatus,
  EXECUTION_STATUS_BADGE_CLASSES,
  EXECUTION_STATUS_LABELS,
  getProgressStepIndex,
  isDispatchBlocked,
  PIPELINE_STAGES_17,
  PROGRESS_BAR_STEPS,
  STAGE_INSTRUCTIONS,
  STAGE_LABELS,
} from "@/lib/orders/workflow";
import type { WaLocale } from "@/lib/whatsapp";

type Props = {
  order: any;
  staff: { id: string; label: string; department: string | null }[];
  canManage: boolean;
  canReleaseQa: boolean;
};

export function OrderDetailClient({ order, staff, canManage, canReleaseQa }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [holdReason, setHoldReason] = useState("");
  const [transporter, setTransporter] = useState("");
  const [trackingNo, setTrackingNo] = useState("");
  const [noteByTask, setNoteByTask] = useState<Record<string, string>>({});
  const [waLocale, setWaLocale] = useState<WaLocale>("hinglish");

  const stepIndex = getProgressStepIndex(order.current_stage, order.status);
  // Fixed: pass linked batches so UI accurately mirrors server-side batch-level QA gate!
  const dispatchBlocked = isDispatchBlocked(order, order.manufacturing_batches);

  const tasksByStage = new Map<string, any[]>();
  for (const t of order.order_tasks ?? []) {
    const arr = tasksByStage.get(t.stage) ?? [];
    arr.push(t);
    tasksByStage.set(t.stage, arr);
  }

  const run = async (fn: () => Promise<any>, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(successMsg);
      router.refresh();
    } catch {
      toast.error("Action failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Progress Bar */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Manufacturing Order Progress
              </p>
              <p className="text-lg font-semibold">
                {order.order_number} ·{" "}
                <span className="font-normal text-muted-foreground">
                  {order.current_stage
                    ? STAGE_LABELS[order.current_stage] ?? order.current_stage
                    : "Sales Order Draft"}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {order.status === "QC_HOLD" ? (
                <Badge variant="destructive">QC Hold — Dispatch Blocked</Badge>
              ) : null}
              {order.qa_released ? (
                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                  QA Released{" "}
                  {order.qa_released_at
                    ? `· ${new Date(order.qa_released_at).toLocaleDateString("en-IN")}`
                    : ""}
                </Badge>
              ) : (
                <Badge variant="outline">QA Release Pending</Badge>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {PROGRESS_BAR_STEPS.map((step, i) => {
              const done = i < stepIndex || order.status === "DELIVERED";
              const active = i === stepIndex && order.status !== "DELIVERED";
              return (
                <div
                  key={step.key}
                  className={[
                    "rounded-md border px-2 py-2 text-center text-xs font-semibold transition-colors",
                    done
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : active
                      ? "border-orange-500 bg-orange-50 text-orange-800"
                      : "border-slate-200 bg-slate-50 text-slate-500",
                  ].join(" ")}
                >
                  {step.label}
                </div>
              );
            })}
          </div>

          {order.qc_hold_reason ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <strong>QC Hold Reason:</strong> {order.qc_hold_reason}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Visual 17-Stage Kanban Manufacturing Pipeline */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            17-Stage Manufacturing Kanban Pipeline (Parallel RM/PM + Mandatory QA Gate)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {PIPELINE_STAGES_17.map((stage, idx) => {
              const stageTasks = tasksByStage.get(stage) ?? [];
              const latestTask = stageTasks[stageTasks.length - 1];
              const appr = latestTask ? deriveApprovalStatus(latestTask) : null;
              const isCurrent = order.current_stage === stage;
              const isConfirmed =
                stage === "ORDER_CONFIRMED" && order.status !== "DRAFT";
              const isDone =
                isConfirmed ||
                appr === "APPROVED" ||
                order.status === "DELIVERED";
              const isHold = appr === "ON_HOLD";
              const isDelayed =
                latestTask?.due_at &&
                appr !== "APPROVED" &&
                new Date(latestTask.due_at).getTime() < Date.now();

              const cardStyle = isHold
                ? "border-red-400 bg-red-50"
                : isDone
                ? "border-emerald-300 bg-emerald-50/70"
                : isCurrent
                ? "border-orange-400 bg-orange-50/80 ring-1 ring-orange-300"
                : isDelayed
                ? "border-amber-400 bg-amber-50/60"
                : "border-slate-200 bg-slate-50/60";

              const statusText = isHold
                ? "On Hold"
                : isDone
                ? "Completed"
                : isCurrent
                ? "Current"
                : appr === "PENDING" && latestTask
                ? "Pending Approval"
                : "Upcoming";

              return (
                <div key={stage} className={`rounded-lg border p-3 text-xs space-y-1.5 ${cardStyle}`}>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] text-muted-foreground">
                      #{idx + 1}
                    </span>
                    <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold">
                      {statusText}
                    </span>
                  </div>
                  <p className="font-semibold leading-snug text-slate-900">
                    {STAGE_LABELS[stage] ?? stage}
                  </p>
                  {latestTask ? (
                    <div className="text-[11px] text-muted-foreground space-y-0.5">
                      <p>
                        {latestTask.assignee?.name ||
                          latestTask.assignee?.email ||
                          latestTask.department}
                      </p>
                      {latestTask.due_at ? (
                        <p className={isDelayed ? "font-semibold text-red-700" : ""}>
                          Due {new Date(latestTask.due_at).toLocaleDateString("en-IN")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Primary Order Actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        {canManage && (order.status === "DRAFT" || order.status === "SUBMITTED") ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Confirm Order</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Starts Production Planning / parallel RM &amp; PM tasks and queues WhatsApp notifications automatically.
              </p>
              <Button
                className="w-full min-h-[44px]"
                disabled={busy}
                onClick={() =>
                  run(() => confirmOrder(order.id), "Order confirmed and initial tasks created")
                }
              >
                <Play className="mr-2 h-4 w-4" />
                Confirm Order
              </Button>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">QC / QA Release Control</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {canReleaseQa ? (
              <Button
                className="w-full min-h-[44px] bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={busy || order.status === "DELIVERED"}
                onClick={() =>
                  run(() => releaseOrderFromQa({ orderId: order.id }), "Order released by QA")
                }
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                QA Release for Dispatch
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Strict GMP gate: only active QA department users can release orders and batches for dispatch (no admin/manager bypass).
              </p>
            )}
            <div className="flex gap-2">
              <Input
                placeholder="Reason for QC hold"
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                disabled={busy}
              />
              <Button
                variant="destructive"
                disabled={busy || !holdReason.trim()}
                onClick={() =>
                  run(
                    () => putOrderOnQcHold({ orderId: order.id, reason: holdReason }),
                    "Order placed on QC hold"
                  ).then(() => setHoldReason(""))
                }
              >
                <AlertTriangle className="mr-1 h-4 w-4" />
                Hold
              </Button>
            </div>
          </CardContent>
        </Card>

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Dispatch</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {dispatchBlocked ? (
                <p className="text-xs font-medium text-red-700">
                  Blocked until QA releases this order and every linked manufacturing batch.
                </p>
              ) : null}
              <Input
                placeholder="Transporter"
                value={transporter}
                onChange={(e) => setTransporter(e.target.value)}
                disabled={busy || dispatchBlocked}
              />
              <Input
                placeholder="LR / Tracking number"
                value={trackingNo}
                onChange={(e) => setTrackingNo(e.target.value)}
                disabled={busy || dispatchBlocked}
              />
              <Button
                className="w-full min-h-[44px]"
                disabled={busy || dispatchBlocked}
                onClick={() =>
                  run(
                    () =>
                      createDispatchForOrder({
                        orderId: order.id,
                        transporter,
                        tracking_number: trackingNo,
                      }),
                    "Dispatch recorded"
                  )
                }
              >
                <Truck className="mr-2 h-4 w-4" />
                Record Dispatch
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Tasks & Dual-Status Approval Controls */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">
            Manufacturing Tasks ({order.order_tasks?.length ?? 0})
          </CardTitle>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">WhatsApp Language:</span>
            <select
              className="h-8 rounded-md border bg-background px-2 text-xs"
              value={waLocale}
              onChange={(e) => setWaLocale(e.target.value as WaLocale)}
            >
              <option value="hinglish">Hinglish</option>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {(order.order_tasks ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No tasks yet. Confirm the order to start workflow tasks.
            </p>
          ) : (
            order.order_tasks.map((task: any) => {
              const exec = deriveExecutionStatus(task);
              const appr = deriveApprovalStatus(task);
              const noteVal = noteByTask[task.id] ?? "";
              return (
                <div key={task.id} className="rounded-lg border p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {STAGE_LABELS[task.stage] ?? task.stage}
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {task.task_code || `TSK-${String(task.id).slice(0, 8).toUpperCase()}`}
                        </span>
                        <Badge variant="outline">{task.department}</Badge>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            EXECUTION_STATUS_BADGE_CLASSES[exec] ?? ""
                          }`}
                        >
                          Work: {EXECUTION_STATUS_LABELS[exec]}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            APPROVAL_STATUS_BADGE_CLASSES[appr] ?? ""
                          }`}
                        >
                          Approval: {APPROVAL_STATUS_LABELS[appr]}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {task.instructions || STAGE_INSTRUCTIONS[task.stage]?.en}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Assigned: {task.assignee?.name || task.assignee?.email || "Unassigned"}
                        {task.due_at ? ` · Due ${new Date(task.due_at).toLocaleString("en-IN")}` : ""}
                      </p>
                      {task.hold_reason ? (
                        <p className="text-xs font-medium text-red-700">Hold: {task.hold_reason}</p>
                      ) : null}
                      {task.rejection_reason ? (
                        <p className="text-xs font-medium text-rose-700">
                          Rejected: {task.rejection_reason}
                        </p>
                      ) : null}
                      {task.approval_remarks ? (
                        <p className="text-xs text-emerald-700">
                          Approval remarks: {task.approval_remarks}
                        </p>
                      ) : null}
                    </div>

                    {appr !== "APPROVED" ? (
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || exec === "ACCEPTED" || exec === "COMPLETED"}
                          onClick={() =>
                            run(() => acceptOrderTask(task.id), "Task accepted")
                          }
                        >
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || exec === "IN_PROGRESS" || exec === "COMPLETED"}
                          onClick={() =>
                            run(() => startOrderTask(task.id), "Work started")
                          }
                        >
                          Start
                        </Button>
                        <Button
                          size="sm"
                          className="bg-indigo-600 text-white hover:bg-indigo-700"
                          disabled={busy || exec === "COMPLETED"}
                          onClick={() =>
                            run(
                              () =>
                                submitOrderTaskForApproval({
                                  taskId: task.id,
                                  completionNotes: noteVal,
                                }),
                              "Marked completed & sent for approval"
                            )
                          }
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          Complete
                        </Button>
                        <Button
                          size="sm"
                          className="bg-emerald-600 text-white hover:bg-emerald-700"
                          disabled={busy}
                          onClick={() =>
                            run(
                              () => approveOrderTask({ taskId: task.id, remarks: noteVal }),
                              "Task approved & next stage generated"
                            )
                          }
                        >
                          <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                          Approve
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {appr !== "APPROVED" ? (
                    <div className="flex flex-wrap gap-2">
                      <Input
                        className="max-w-xs"
                        placeholder="Remarks / mandatory reject or hold reason"
                        value={noteVal}
                        onChange={(e) =>
                          setNoteByTask((p) => ({ ...p, [task.id]: e.target.value }))
                        }
                        disabled={busy}
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy || !noteVal.trim()}
                        onClick={() =>
                          run(
                            () => rejectOrderTask({ taskId: task.id, reason: noteVal }),
                            "Task rejected & rework task created"
                          )
                        }
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50"
                        disabled={busy || !noteVal.trim()}
                        onClick={() =>
                          run(
                            () => holdOrderTask({ taskId: task.id, reason: noteVal }),
                            "Task placed on hold"
                          )
                        }
                      >
                        <PauseCircle className="mr-1 h-3.5 w-3.5" />
                        Hold
                      </Button>
                      {canManage ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            const res = await queueWhatsAppForTask({
                              taskId: task.id,
                              event: order.status === "QC_HOLD" ? "qc_hold" : "new_task",
                              locale: waLocale,
                              includeUpdateLink: true,
                            });
                            if (res?.error) {
                              toast.error(res.error);
                              return;
                            }
                            toast.success("Added to Messages to Send queue");
                            router.refresh();
                          }}
                        >
                          <MessageSquare className="mr-1 h-3.5 w-3.5" />
                          Queue WhatsApp
                        </Button>
                      ) : null}
                      {canManage ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={async () => {
                            const res = await generateTaskUpdateLink(task.id);
                            if (res?.error) {
                              toast.error(res.error);
                              return;
                            }
                            if (res?.url) {
                              try {
                                await navigator.clipboard.writeText(res.url);
                                toast.success("7-day secure task link copied");
                              } catch {
                                toast.success(`Link created: ${res.url}`);
                              }
                            }
                          }}
                        >
                          <Link2 className="mr-1 h-3.5 w-3.5" />
                          Copy Task Link
                        </Button>
                      ) : null}
                      {canManage ? (
                        <select
                          aria-label="Reassign task"
                          className="h-9 rounded-md border bg-background px-2 text-xs"
                          value={task.assigned_to ?? ""}
                          onChange={(e) =>
                            run(
                              () =>
                                assignOrderTask({
                                  taskId: task.id,
                                  assigned_to: e.target.value || null,
                                }),
                              "Task reassigned & WhatsApp queued"
                            )
                          }
                          disabled={busy}
                        >
                          <option value="">Unassigned</option>
                          {staff.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Complete Stage History Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Order Stage Timeline &amp; Audit History</CardTitle>
        </CardHeader>
        <CardContent>
          {(order.stage_history ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No history yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {order.stage_history.map((h: any) => (
                <li
                  key={h.id}
                  className="flex flex-wrap justify-between gap-2 border-b pb-2 last:border-b-0"
                >
                  <div>
                    <span className="font-medium">{STAGE_LABELS[h.stage] ?? h.stage}</span>{" "}
                    <span className="text-xs text-muted-foreground">({h.status})</span>
                    {h.approval_status ? (
                      <Badge variant="outline" className="ml-2 text-[10px]">
                        {h.approval_status}
                      </Badge>
                    ) : null}
                    {h.notes ? (
                      <p className="text-xs text-muted-foreground">{h.notes}</p>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(h.changed_at).toLocaleString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
