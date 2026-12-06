"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { markCompanyNotificationRead, markAllCompanyNotificationsRead } from "../actions";

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await markCompanyNotificationRead({ notificationId });
          if (!result.ok) toast({ title: result.message ?? "Could not update.", tone: "error" });
        })
      }
    >
      {pending ? "…" : "Mark read"}
    </Button>
  );
}

export function MarkAllReadButton() {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await markAllCompanyNotificationsRead();
          toast({ title: result.message ?? "Done", tone: result.ok ? "success" : "error" });
        })
      }
    >
      {pending ? "Working…" : "Mark all as read"}
    </Button>
  );
}
