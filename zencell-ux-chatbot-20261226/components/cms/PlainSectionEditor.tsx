"use client";

import React from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MediaPickerDialog, type MediaItem } from "./MediaPickerDialog";

export type EditableSection = {
  type: "hero" | "rich_text" | "cards" | "cta" | "faq" | "contact_form";
  order: number;
  enabled: boolean;
  content: Record<string, any>;
};

const SECTION_TYPE_LABELS: Record<EditableSection["type"], string> = {
  hero: "Hero Banner",
  rich_text: "Text Block",
  cards: "Cards Grid",
  cta: "Call to Action",
  faq: "FAQ List",
  contact_form: "Enquiry Form",
};

export function PlainSectionEditor({
  sections,
  onChange,
  media,
}: {
  sections: EditableSection[];
  onChange: (next: EditableSection[]) => void;
  media: MediaItem[];
}) {
  const updateAt = (idx: number, patch: Partial<EditableSection>) => {
    onChange(sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const updateContent = (idx: number, key: string, value: any) => {
    onChange(
      sections.map((s, i) =>
        i === idx ? { ...s, content: { ...(s.content ?? {}), [key]: value } } : s
      )
    );
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange(copy.map((s, i) => ({ ...s, order: i })));
  };

  const remove = (idx: number) => {
    onChange(sections.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i })));
  };

  const addSection = (type: EditableSection["type"]) => {
    const defaultContent: Record<string, any> =
      type === "cards" || type === "faq"
        ? { title: "", title_hi: "", items: [] }
        : type === "contact_form"
        ? { formType: "PCD_FRANCHISE", title: "Enquiry", body: "" }
        : { title: "", title_hi: "" };
    onChange([
      ...sections,
      { type, order: sections.length, enabled: true, content: defaultContent },
    ]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/20 p-2.5">
        <span className="text-xs font-medium text-muted-foreground mr-1">Add section:</span>
        {(Object.keys(SECTION_TYPE_LABELS) as EditableSection["type"][]).map((type) => (
          <Button
            key={type}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addSection(type)}
          >
            <Plus className="mr-1 h-3 w-3" />
            {SECTION_TYPE_LABELS[type]}
          </Button>
        ))}
      </div>

      {sections.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          No sections yet. Click a button above to add a section block.
        </p>
      ) : (
        sections.map((section, idx) => {
          const c = section.content ?? {};
          const items: any[] = Array.isArray(c.items) ? c.items : [];

          return (
            <div
              key={`${section.type}-${idx}`}
              className={`rounded-lg border p-4 space-y-3 ${section.enabled ? "bg-card" : "bg-muted/30 opacity-75"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div className="text-sm font-semibold">
                  {idx + 1}. {SECTION_TYPE_LABELS[section.type] ?? section.type}
                  {!section.enabled ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">(Hidden)</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, -1)} disabled={idx === 0} title="Move up">
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, 1)} disabled={idx === sections.length - 1} title="Move down">
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => updateAt(idx, { enabled: !section.enabled })}
                    title={section.enabled ? "Hide section" : "Show section"}
                  >
                    {section.enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => remove(idx)} title="Delete section">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {section.type === "hero" ? (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Eyebrow (EN)</Label>
                      <Input value={c.eyebrow ?? ""} onChange={(e) => updateContent(idx, "eyebrow", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Eyebrow (HI)</Label>
                      <Input value={c.eyebrow_hi ?? ""} onChange={(e) => updateContent(idx, "eyebrow_hi", e.target.value)} />
                    </div>
                  </>
                ) : null}

                <div className="space-y-1">
                  <Label className="text-xs">Heading (EN)</Label>
                  <Input value={c.title ?? ""} onChange={(e) => updateContent(idx, "title", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Heading (HI)</Label>
                  <Input value={c.title_hi ?? ""} onChange={(e) => updateContent(idx, "title_hi", e.target.value)} />
                </div>

                {section.type === "hero" || section.type === "cta" || section.type === "contact_form" ? (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Subtitle / Body (EN)</Label>
                      <Textarea rows={2} value={c.subtitle ?? c.body ?? ""} onChange={(e) => updateContent(idx, section.type === "hero" ? "subtitle" : "body", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Subtitle / Body (HI)</Label>
                      <Textarea rows={2} value={c.subtitle_hi ?? c.body_hi ?? ""} onChange={(e) => updateContent(idx, section.type === "hero" ? "subtitle_hi" : "body_hi", e.target.value)} />
                    </div>
                  </>
                ) : null}

                {section.type === "rich_text" ? (
                  <>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Body Text (EN)</Label>
                      <Textarea rows={4} value={c.body ?? ""} onChange={(e) => updateContent(idx, "body", e.target.value)} />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Body Text (HI)</Label>
                      <Textarea rows={4} value={c.body_hi ?? ""} onChange={(e) => updateContent(idx, "body_hi", e.target.value)} />
                    </div>
                  </>
                ) : null}

                {section.type === "hero" ? (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Primary Button Label</Label>
                      <Input value={c.primaryCtaLabel ?? ""} onChange={(e) => updateContent(idx, "primaryCtaLabel", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Primary Button Link</Label>
                      <Input value={c.primaryCtaHref ?? ""} placeholder="/contact" onChange={(e) => updateContent(idx, "primaryCtaHref", e.target.value)} />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label className="text-xs">Hero Image URL</Label>
                      <div className="flex gap-2">
                        <Input value={c.image_url ?? ""} placeholder="https://..." onChange={(e) => updateContent(idx, "image_url", e.target.value)} />
                        <MediaPickerDialog media={media} onSelect={(url) => updateContent(idx, "image_url", url)} />
                      </div>
                    </div>
                  </>
                ) : null}

                {section.type === "cta" ? (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs">Button Label</Label>
                      <Input value={c.buttonLabel ?? ""} onChange={(e) => updateContent(idx, "buttonLabel", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Button Link</Label>
                      <Input value={c.buttonHref ?? ""} placeholder="/contact" onChange={(e) => updateContent(idx, "buttonHref", e.target.value)} />
                    </div>
                  </>
                ) : null}

                {section.type === "contact_form" ? (
                  <div className="space-y-1">
                    <Label className="text-xs">Enquiry Form Type</Label>
                    <select
                      className="flex h-9 w-full rounded-md border bg-background px-2 text-sm"
                      value={c.formType ?? "PCD_FRANCHISE"}
                      onChange={(e) => updateContent(idx, "formType", e.target.value)}
                    >
                      <option value="PCD_FRANCHISE">PCD Franchise</option>
                      <option value="BRAND_OWNER">Third-Party Manufacturing</option>
                      <option value="EXPORT">Export</option>
                    </select>
                  </div>
                ) : null}
              </div>

              {section.type === "cards" || section.type === "faq" ? (
                <div className="space-y-2 border-t pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      {section.type === "cards" ? "Cards" : "FAQ Items"} ({items.length})
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateContent(idx, "items", [
                          ...items,
                          section.type === "cards"
                            ? { title: "", body: "", href: "", label: "Learn more" }
                            : { question: "", answer: "" },
                        ])
                      }
                    >
                      <Plus className="mr-1 h-3 w-3" /> Add item
                    </Button>
                  </div>
                  {items.map((it, itemIdx) => (
                    <div key={itemIdx} className="grid gap-2 rounded border bg-muted/20 p-2.5 sm:grid-cols-2">
                      {section.type === "cards" ? (
                        <>
                          <Input
                            placeholder="Card title"
                            value={it.title ?? ""}
                            onChange={(e) => {
                              const next = items.map((x, k) => (k === itemIdx ? { ...x, title: e.target.value } : x));
                              updateContent(idx, "items", next);
                            }}
                          />
                          <Input
                            placeholder="Link (e.g. /export)"
                            value={it.href ?? ""}
                            onChange={(e) => {
                              const next = items.map((x, k) => (k === itemIdx ? { ...x, href: e.target.value } : x));
                              updateContent(idx, "items", next);
                            }}
                          />
                          <Textarea
                            className="sm:col-span-2"
                            rows={2}
                            placeholder="Card description"
                            value={it.body ?? ""}
                            onChange={(e) => {
                              const next = items.map((x, k) => (k === itemIdx ? { ...x, body: e.target.value } : x));
                              updateContent(idx, "items", next);
                            }}
                          />
                        </>
                      ) : (
                        <>
                          <Input
                            className="sm:col-span-2"
                            placeholder="Question"
                            value={it.question ?? ""}
                            onChange={(e) => {
                              const next = items.map((x, k) => (k === itemIdx ? { ...x, question: e.target.value } : x));
                              updateContent(idx, "items", next);
                            }}
                          />
                          <Textarea
                            className="sm:col-span-2"
                            rows={2}
                            placeholder="Answer"
                            value={it.answer ?? ""}
                            onChange={(e) => {
                              const next = items.map((x, k) => (k === itemIdx ? { ...x, answer: e.target.value } : x));
                              updateContent(idx, "items", next);
                            }}
                          />
                        </>
                      )}
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => updateContent(idx, "items", items.filter((_, k) => k !== itemIdx))}
                        >
                          Remove item
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}
