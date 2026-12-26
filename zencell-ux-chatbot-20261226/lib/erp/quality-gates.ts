/**
 * Phase 8 Quality Gate Helpers (pure, framework-agnostic).
 *
 * Critical pharmaceutical control:
 * - ONLY batches with `qaDisposition === "RELEASED"` may enter finished goods
 *   or be dispatched.
 * - Order-level `qa_released` can NEVER bypass an unreleased, HOLD, or REJECTED batch.
 *
 * Note: this software supports records and controls; it is not by itself GMP,
 * Schedule M, or electronic-signature validation. The owner's QA team must validate
 * it before relying on it in production.
 */

export type QaDisposition = "PENDING" | "HOLD" | "RELEASED" | "REJECTED";

export interface BatchGateInput {
  id?: string;
  batch_number?: string;
  qaDisposition?: string | null;
}

export function isBatchReleasedForFgOrDispatch(batch: BatchGateInput | null | undefined): boolean {
  if (!batch) return false;
  return batch.qaDisposition === "RELEASED";
}

export function checkOrderBatchesForDispatch(
  batches: ReadonlyArray<BatchGateInput> | null | undefined
): { allowed: true } | { allowed: false; blockedBatches: string[]; reason: string } {
  if (!batches || batches.length === 0) {
    return { allowed: true };
  }
  const blocked = batches.filter((b) => !isBatchReleasedForFgOrDispatch(b));
  if (blocked.length === 0) {
    return { allowed: true };
  }
  const labels = blocked.map(
    (b) => `${b.batch_number || b.id || "batch"} (${b.qaDisposition || "PENDING"})`
  );
  return {
    allowed: false,
    blockedBatches: labels,
    reason: `Dispatch blocked: batch(es) not QA RELEASED — ${labels.join(", ")}. Order-level qa_released cannot bypass batch-level QA disposition.`,
  };
}

export function validateQaDispositionRequest(params: {
  decision: string;
  remarks?: string | null;
  actorId?: string | null;
  actorDepartment?: string | null;
  actorActive?: boolean | null;
}): { ok: true } | { ok: false; error: string } {
  if (!params.actorId || params.actorActive === false || params.actorDepartment !== "QA") {
    return {
      ok: false,
      error: "Only an active, named QA department user can record a QA batch disposition.",
    };
  }
  if (!["HOLD", "RELEASED", "REJECTED"].includes(params.decision)) {
    return {
      ok: false,
      error: "QA disposition must be HOLD, RELEASED, or REJECTED.",
    };
  }
  if (!params.remarks || params.remarks.trim().length === 0) {
    return {
      ok: false,
      error: "Remarks are mandatory for every QA batch disposition decision.",
    };
  }
  return { ok: true };
}

export function canEditQualitySpec(status: string): boolean {
  return status === "DRAFT";
}
