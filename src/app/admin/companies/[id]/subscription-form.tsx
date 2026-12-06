"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { changeSubscriptionAction } from "../../actions";

const STATUSES = ["TRIAL", "ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"];

export function SubscriptionForm({
  companyId,
  plans,
}: {
  companyId: string;
  plans: { id: string; name: string }[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");
  const [status, setStatus] = useState("TRIAL");
  const [renewsAt, setRenewsAt] = useState("");

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await changeSubscriptionAction({ companyId, planId, status, renewsAt: renewsAt || undefined });
      if (result.ok) {
        toast({ title: result.message ?? "Subscription updated.", tone: "success" });
        router.refresh();
      } else {
        setError(result.message ?? "Could not update the subscription.");
      }
    });
  }

  return (
    <div className="rounded-md border bg-slate-50 p-3">
      <p className="mb-2 text-sm font-medium text-slate-700">Change plan / add history</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <div>
          <Label htmlFor="plan">Plan</Label>
          <Select id="plan" value={planId} onChange={(e) => setPlanId(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="renewsAt">Renews on</Label>
          <Input id="renewsAt" type="date" value={renewsAt} onChange={(e) => setRenewsAt(e.target.value)} />
        </div>
      </div>
      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}
      <Button className="mt-3" size="sm" onClick={submit} disabled={pending || !planId}>
        {pending ? "Saving…" : "Apply"}
      </Button>
    </div>
  );
}
