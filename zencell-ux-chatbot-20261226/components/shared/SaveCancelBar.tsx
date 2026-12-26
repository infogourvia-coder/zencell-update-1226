"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SaveCancelBar({
  dirty = true,
  saving = false,
  saveLabel = "Save changes",
  cancelLabel = "Cancel",
  error,
  onSave,
  onCancel,
  className,
}: {
  dirty?: boolean;
  saving?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  error?: string | null;
  onSave?: () => void;
  onCancel: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 flex flex-col gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 text-xs">
        {error ? (
          <p role="alert" className="font-medium text-red-600">
            {error}
          </p>
        ) : dirty ? (
          <p className="text-muted-foreground">You have unsaved changes.</p>
        ) : (
          <p className="text-muted-foreground">All changes saved.</p>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving} className="h-10">
          {cancelLabel}
        </Button>
        <Button
          type={onSave ? "button" : "submit"}
          onClick={onSave}
          disabled={saving || !dirty}
          className="h-10"
        >
          {saving ? "Saving..." : saveLabel}
        </Button>
      </div>
    </div>
  );
}
