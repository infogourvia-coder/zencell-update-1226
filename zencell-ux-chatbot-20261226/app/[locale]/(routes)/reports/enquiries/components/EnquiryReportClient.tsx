"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

const DATASETS = [
  { key: "source", label: "Source" },
  { key: "type", label: "Type" },
  { key: "stage", label: "Stage" },
  { key: "state", label: "State" },
  { key: "territory", label: "Territory" },
  { key: "campaign", label: "Campaign" },
] as const;

export function EnquiryReportClient({ currentDataset }: { currentDataset: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setDataset(ds: string) {
    const p = new URLSearchParams(searchParams?.toString() || "");
    p.set("dataset", ds);
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground mr-1">CSV export dataset:</span>
      {DATASETS.map((d) => (
        <Button
          key={d.key}
          type="button"
          size="sm"
          variant={currentDataset === d.key ? "default" : "outline"}
          onClick={() => setDataset(d.key)}
        >
          {d.label}
        </Button>
      ))}
    </div>
  );
}
