"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { ListFilterBar } from "@/components/shared/ListFilterBar";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { movePipelineStage } from "@/actions/crm/pipeline";
import { isReasonRequiredForStage, type PipelineStageDef } from "@/lib/crm/pipeline";

type PipelineItem = {
  id: string;
  name: string;
  stage: string;
  expected_revenue: number;
  currency: string;
  loss_reason: string | null;
  follow_up_date: string | null;
  accountName: string | null;
  ownerName: string;
  quotationNumber: string | null;
  quotationId: string | null;
};

export function PipelineClient({
  stages,
  initialItems,
  error,
}: {
  stages: PipelineStageDef[];
  initialItems: PipelineItem[];
  error: string | null;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [search, setSearch] = React.useState("");
  const [stageFilter, setStageFilter] = React.useState("");
  const [movingId, setMovingId] = React.useState<string | null>(null);
  const [pendingReasonMove, setPendingReasonMove] = React.useState<{
    item: PipelineItem;
    toStage: string;
  } | null>(null);

  const stageLabelMap = React.useMemo(
    () => new Map(stages.map((s) => [s.code, s.label])),
    [stages]
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (stageFilter && item.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.accountName || "").toLowerCase().includes(q) ||
        (item.quotationNumber || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, stageFilter]);

  const executeMove = async (item: PipelineItem, toStage: string, reason?: string) => {
    setMovingId(item.id);
    const res = await movePipelineStage({ opportunityId: item.id, toStage, reason });
    setMovingId(null);
    if (!res.ok) {
      toast.error(res.error || "Failed to move stage.");
      return;
    }
    setItems((prev) =>
      prev.map((x) =>
        x.id === item.id ? { ...x, stage: toStage, loss_reason: reason ?? null } : x
      )
    );
    toast.success(`Moved to ${stageLabelMap.get(toStage) ?? toStage}.`);
    setPendingReasonMove(null);
    router.refresh();
  };

  const requestStageMove = (item: PipelineItem, toStage: string) => {
    if (!toStage || toStage === item.stage) return;
    if (isReasonRequiredForStage(toStage)) {
      setPendingReasonMove({ item, toStage });
      return;
    }
    void executeMove(item, toStage);
  };

  const MoveStageSelect = ({ item }: { item: PipelineItem }) => (
    <select
      aria-label={`Move stage for ${item.name}`}
      value={item.stage}
      disabled={movingId === item.id}
      onChange={(e) => requestStageMove(item, e.target.value)}
      className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs font-medium"
    >
      {stages.map((s) => (
        <option key={s.code} value={s.code}>
          {s.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilterBar
          className="flex-1"
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search deal, account, quotation..."
          filters={[
            {
              key: "stage",
              label: "Stage",
              value: stageFilter,
              onChange: setStageFilter,
              options: stages.map((s) => ({ label: s.label, value: s.code })),
            },
          ]}
          onReset={() => {
            setSearch("");
            setStageFilter("");
          }}
        />
        <HelpDrawer
          guide={{
            title: "Sales Pipeline",
            purpose: "Track deals from New Inquiry to Completed, plus Lost and Cancelled with mandatory reason.",
            whoUsesIt: "Sales, Managers, and Admins.",
            howToEdit: [
              "On mobile or desktop, use the Move stage dropdown on any card or row.",
              "Moving to Lost or Cancelled requires entering a reason.",
            ],
            nextStep: "Create a quotation from an opportunity, then convert the accepted quotation into a Sales Order.",
          }}
        />
      </div>

      <Tabs defaultValue="board" className="w-full">
        <TabsList className="grid w-full max-w-xs grid-cols-2">
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="list">List</TabsTrigger>
        </TabsList>

        <TabsContent value="board" className="mt-4">
          {error ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {error}
            </div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-3">
              {stages.map((stage) => {
                const columnItems = filtered.filter((i) => i.stage === stage.code);
                return (
                  <Card key={stage.code} className="w-72 shrink-0 bg-muted/20">
                    <CardHeader className="p-3 pb-2">
                      <CardTitle className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide">
                        <span className="truncate">{stage.label}</span>
                        <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-bold">
                          {columnItems.length}
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 p-2 pt-0">
                      {columnItems.length === 0 ? (
                        <p className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">
                          No deals
                        </p>
                      ) : (
                        columnItems.map((item) => (
                          <div key={item.id} className="space-y-2 rounded-md border bg-card p-3 shadow-sm">
                            <Link
                              href={`/crm/opportunities/${item.id}`}
                              className="block text-sm font-semibold text-primary hover:underline"
                            >
                              {item.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {item.accountName || "No account"} • {item.ownerName}
                            </p>
                            <p className="text-xs font-medium">
                              {item.currency} {Number(item.expected_revenue || 0).toFixed(2)}
                            </p>
                            {item.quotationNumber && item.quotationId ? (
                              <Link
                                href={`/crm/quotations/${item.quotationId}`}
                                className="inline-block font-mono text-[11px] text-primary underline"
                              >
                                {item.quotationNumber}
                              </Link>
                            ) : null}
                            {item.loss_reason ? (
                              <p className="text-[11px] text-red-700">Reason: {item.loss_reason}</p>
                            ) : null}
                            <MoveStageSelect item={item} />
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="list" className="mt-4">
          <ResponsiveDataList<PipelineItem>
            rows={filtered}
            getRowKey={(i) => i.id}
            error={error}
            emptyTitle="No opportunities in pipeline"
            emptyDescription="Create or convert a lead to see deals here."
            columns={[
              {
                key: "name",
                header: "Deal",
                render: (i) => (
                  <Link href={`/crm/opportunities/${i.id}`} className="font-semibold text-primary hover:underline">
                    {i.name}
                  </Link>
                ),
              },
              { key: "account", header: "Account", render: (i) => i.accountName || "—" },
              {
                key: "value",
                header: "Value",
                render: (i) => `${i.currency} ${Number(i.expected_revenue || 0).toFixed(2)}`,
              },
              { key: "stage", header: "Stage", render: (i) => <StatusBadge label={stageLabelMap.get(i.stage) ?? i.stage} /> },
              { key: "move", header: "Move Stage", render: (i) => <div className="w-44"><MoveStageSelect item={i} /></div> },
            ]}
            renderCard={(i) => (
              <div className="space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/crm/opportunities/${i.id}`} className="font-semibold text-primary hover:underline">
                    {i.name}
                  </Link>
                  <StatusBadge label={stageLabelMap.get(i.stage) ?? i.stage} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {i.accountName || "No account"} • {i.currency} {Number(i.expected_revenue || 0).toFixed(2)}
                </p>
                <MoveStageSelect item={i} />
              </div>
            )}
          />
        </TabsContent>
      </Tabs>

      <div className="flex justify-end">
        <Button asChild variant="outline" size="sm">
          <Link href="/crm/quotations">View Quotations →</Link>
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(pendingReasonMove)}
        onOpenChange={(open) => {
          if (!open) setPendingReasonMove(null);
        }}
        title={`Mark as ${pendingReasonMove ? stageLabelMap.get(pendingReasonMove.toStage) ?? pendingReasonMove.toStage : ""}`}
        description="A reason is mandatory before closing this opportunity as Lost or Cancelled."
        confirmLabel="Confirm Stage Change"
        destructive
        requireReason
        reasonLabel="Reason"
        reasonPlaceholder="e.g. Price mismatch, timeline delayed, competitor chosen..."
        loading={Boolean(movingId)}
        onConfirm={async (reason) => {
          if (!pendingReasonMove) return;
          await executeMove(pendingReasonMove.item, pendingReasonMove.toStage, reason);
        }}
      />
    </div>
  );
}
