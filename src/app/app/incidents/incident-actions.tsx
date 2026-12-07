"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { toggleIncidentShareAction, updateIncidentStatusAction } from "../actions";

const STATUSES = ["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"];

export function IncidentShareButton({ id, shared }: { id: string; shared: boolean }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await toggleIncidentShareAction({ id, shared: !shared });
          toast({ title: result.message ?? "Done", tone: result.ok ? "success" : "error" });
        })
      }
    >
      {pending ? "…" : shared ? "Unshare" : "Share"}
    </Button>
  );
}

export function IncidentStatusSelect({ id, status }: { id: string; status: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <select
      value={status}
      disabled={pending}
      onChange={(event) =>
        startTransition(async () => {
          const result = await updateIncidentStatusAction({ id, status: event.target.value });
          toast({ title: result.message ?? "Done", tone: result.ok ? "success" : "error" });
        })
      }
      className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700"
    >
      {STATUSES.map((value) => (
        <option key={value} value={value}>
          {value}
        </option>
      ))}
    </select>
  );
}
