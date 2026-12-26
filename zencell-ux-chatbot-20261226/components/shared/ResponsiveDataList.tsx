"use client";

import * as React from "react";
import { AlertCircle, Inbox } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface DataColumn<T> {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => React.ReactNode;
}

export interface ResponsiveDataListProps<T> {
  rows: T[];
  columns: DataColumn<T>[];
  getRowKey: (row: T) => string;
  renderCard: (row: T) => React.ReactNode;
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  className?: string;
}

/**
 * Shared mobile-first list wrapper:
 * - Renders a horizontal-scroll-free card list below `md` (360px, 390px)
 * - Renders a clean table on `md` and desktop viewports
 * - Built-in loading, empty, and error states
 */
export function ResponsiveDataList<T>({
  rows,
  columns,
  getRowKey,
  renderCard,
  loading = false,
  error = null,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filters.",
  emptyAction,
  onRowClick,
  className,
}: ResponsiveDataListProps<T>) {
  if (error) {
    return (
      <div
        role="alert"
        className={cn(
          "flex flex-col items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center",
          className
        )}
      >
        <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <p className="min-w-0 break-words">{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={cn("space-y-3", className)} aria-busy="true" aria-label="Loading records">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 px-4 py-10 text-center",
          className
        )}
      >
        <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">{emptyDescription}</p>
        {emptyAction ? <div className="mt-4">{emptyAction}</div> : null}
      </div>
    );
  }

  return (
    <div className={cn("w-full min-w-0", className)}>
      {/* Mobile card view */}
      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <div
            key={getRowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cn(
              "rounded-lg border bg-card p-4 shadow-sm",
              onRowClick ? "cursor-pointer transition-colors hover:border-primary/40" : ""
            )}
          >
            {renderCard(row)}
          </div>
        ))}
      </div>

      {/* Tablet / Desktop table view */}
      <div className="hidden overflow-x-auto rounded-lg border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={cn("px-4 py-3 whitespace-nowrap", col.className)}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  onRowClick ? "cursor-pointer transition-colors hover:bg-muted/30" : ""
                )}
              >
                {columns.map((col) => (
                  <td key={col.key} className={cn("px-4 py-3 align-middle", col.className)}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
