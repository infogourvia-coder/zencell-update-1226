"use client";

import React, { useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type MediaItem = {
  id: string;
  key: string;
  url: string | null;
  file_name: string | null;
  alt_en: string | null;
};

export function MediaPickerDialog({
  media,
  onSelect,
  triggerLabel = "Pick image",
}: {
  media: MediaItem[];
  onSelect: (url: string) => void;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Select image from Media Library</DialogTitle>
        </DialogHeader>
        {media.length === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">
            No images in Media Library yet. Upload images in Website CMS → Media.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3 py-2">
            {media.map((m) => {
              const targetUrl = m.url || m.key;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelect(targetUrl);
                    setOpen(false);
                  }}
                  className="rounded-md border p-2 text-left hover:border-primary transition-colors"
                >
                  {m.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.url}
                      alt={m.alt_en || m.file_name || "media"}
                      className="h-24 w-full rounded object-cover bg-muted"
                    />
                  ) : (
                    <div className="flex h-24 w-full items-center justify-center rounded bg-muted text-xs text-muted-foreground">
                      {m.file_name || m.key}
                    </div>
                  )}
                  <p className="mt-1.5 truncate text-xs font-medium">
                    {m.alt_en || m.file_name || "Image"}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
