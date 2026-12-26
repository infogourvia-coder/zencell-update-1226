"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { escalateOverdueTaskToManager } from "@/actions/crm/whatsapp-queue";

export function EscalateTaskButton({ taskId }: { taskId: string }) {
  const [loading, setLoading] = useState(false);

  const handleEscalate = async () => {
    setLoading(true);
    try {
      const res = await escalateOverdueTaskToManager(taskId, "en");
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Added to manager WhatsApp queue.");
      }
    } catch {
      toast.error("Failed to escalate task.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={loading}
      onClick={handleEscalate}
      className="h-9 whitespace-nowrap border-[#0B1F3A]/30 text-xs text-[#0B1F3A] hover:bg-[#0B1F3A]/5"
    >
      {loading ? "Queuing..." : "Escalate"}
    </Button>
  );
}
