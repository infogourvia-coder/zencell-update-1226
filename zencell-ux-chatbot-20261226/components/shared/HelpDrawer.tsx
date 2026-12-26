"use client";

import * as React from "react";
import { HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export interface HelpGuideContent {
  title: string;
  purpose: string;
  whoUsesIt: string;
  requiredInfo?: string[];
  howToCreate?: string[];
  howToEdit?: string[];
  statuses?: Array<{ status: string; meaning: string }>;
  nextStep?: string;
  receivingModule?: string;
}

export function HelpDrawer({
  guide,
  triggerLabel = "Help",
}: {
  guide: HelpGuideContent;
  triggerLabel?: string;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5">
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          <span>{triggerLabel}</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{guide.title}</SheetTitle>
          <SheetDescription>{guide.purpose}</SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-5 text-sm">
          <Section label="Who uses this" body={guide.whoUsesIt} />
          {guide.requiredInfo && guide.requiredInfo.length > 0 ? (
            <ListSection label="Required information" items={guide.requiredInfo} />
          ) : null}
          {guide.howToCreate && guide.howToCreate.length > 0 ? (
            <ListSection label="How to create" items={guide.howToCreate} />
          ) : null}
          {guide.howToEdit && guide.howToEdit.length > 0 ? (
            <ListSection label="How to edit" items={guide.howToEdit} />
          ) : null}
          {guide.statuses && guide.statuses.length > 0 ? (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status meanings
              </h4>
              <dl className="mt-2 space-y-2">
                {guide.statuses.map((s) => (
                  <div key={s.status} className="rounded-md border p-2.5">
                    <dt className="font-semibold text-foreground">{s.status}</dt>
                    <dd className="mt-0.5 text-xs text-muted-foreground">{s.meaning}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {guide.nextStep ? <Section label="Next step" body={guide.nextStep} /> : null}
          {guide.receivingModule ? (
            <Section label="Next / receiving module" body={guide.receivingModule} />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Section({ label, body }: { label: string; body: string }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h4>
      <p className="mt-1 text-foreground leading-6">{body}</p>
    </div>
  );
}

function ListSection({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h4>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-foreground leading-6">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
