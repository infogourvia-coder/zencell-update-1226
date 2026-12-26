"use client";

import { useState } from "react";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { reorderFeaturedProducts } from "@/actions/cms/catalogue";
import type { AdminProductRow } from "./ProductFormDialog";

function SortableFeaturedItem({
  row,
  rank,
  onRemove,
}: {
  row: AdminProductRow;
  rank: number;
  onRemove: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: row.id! });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-md border bg-card px-3 py-2.5 text-sm shadow-sm"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
        aria-label={`Drag ${row.name}`}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <Badge variant="secondary" className="w-8 justify-center font-mono">
        {rank}
      </Badge>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{row.name}</div>
        <div className="truncate text-xs text-muted-foreground">
          {row.code} · {row.category_slug} · {row.strength || "—"}
        </div>
      </div>
      <Button type="button" size="icon" variant="ghost" onClick={() => onRemove(row.id!)} aria-label="Remove from Top 30">
        <X className="h-4 w-4 text-muted-foreground" />
      </Button>
    </div>
  );
}

export function TopFeaturedReorder({
  initial,
  onChanged,
}: {
  initial: AdminProductRow[];
  onChanged: () => void;
}) {
  const [items, setItems] = useState<AdminProductRow[]>(() =>
    [...initial].sort((a, b) => (a.featuredRank ?? 999) - (b.featuredRank ?? 999))
  );
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const oldIndex = prev.findIndex((i) => i.id === active.id);
      const newIndex = prev.findIndex((i) => i.id === over.id);
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const handleRemove = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await reorderFeaturedProducts(items.map((i) => i.id!).filter(Boolean));
    setSaving(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success("Top 30 order saved");
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">Top 30 Featured Products ({items.length}/30)</h3>
          <p className="text-xs text-muted-foreground">
            Suggested list (not sales data). Drag handles to reorder, then click Save Order.
          </p>
        </div>
        <Button onClick={handleSave} disabled={saving} size="sm">
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {saving ? "Saving..." : "Save Order"}
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          No featured products selected yet. Toggle the star icon on products in the All Products tab to add up to 30.
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={items.map((i) => i.id!)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {items.map((row, idx) => (
                <SortableFeaturedItem key={row.id} row={row} rank={idx + 1} onRemove={handleRemove} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
