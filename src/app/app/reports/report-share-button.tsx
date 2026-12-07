"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { toggleReportShareAction } from "../actions";

export function ReportShareButton({ id, shared }: { id: string; shared: boolean }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await toggleReportShareAction({ id, shared: !shared });
          toast({ title: result.message ?? "Done", tone: result.ok ? "success" : "error" });
        })
      }
    >
      {pending ? "…" : shared ? "Unshare" : "Share"}
    </Button>
  );
}
