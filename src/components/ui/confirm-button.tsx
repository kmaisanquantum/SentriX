"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action";
import { Button, type ButtonProps } from "./button";
import { Dialog } from "./dialog";
import { useToast } from "./toast";

/**
 * Renders a button that opens a confirmation dialog before invoking a server action.
 * The action always re-checks permissions server-side; this is only a UX safeguard.
 */
export function ConfirmButton({
  label,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  action,
  fields = {},
  variant = "default",
  size = "md",
  successMessage,
}: {
  label: string;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  action: (fields: Record<string, string>) => Promise<ActionResult>;
  fields?: Record<string, string>;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  successMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await action(fields);
      if (result.ok) {
        toast({ title: successMessage ?? result.message ?? "Done", tone: "success" });
        setOpen(false);
      } else {
        setError(result.message ?? "Something went wrong.");
      }
    });
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {label}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              {cancelLabel}
            </Button>
            <Button variant={variant} onClick={confirm} disabled={pending}>
              {pending ? "Working…" : confirmLabel}
            </Button>
          </>
        }
      >
        {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      </Dialog>
    </>
  );
}
