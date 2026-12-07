"use client";

import { useFormState } from "react-dom";
import { updatePlanAction } from "../actions";
import { Input, Label, Textarea, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export type PlanEditorValues = {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  maxUsers: number;
  maxCustomers: number;
  maxSites: number;
  modules: string[];
  active: boolean;
};

export function PlanEditor({ plan }: { plan: PlanEditorValues }) {
  const [state, action] = useFormState(updatePlanAction, null);

  return (
    <form action={action}>
      <input type="hidden" name="id" value={plan.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor={`name-${plan.id}`}>Name</Label>
          <Input id={`name-${plan.id}`} name="name" defaultValue={plan.name} required />
          <FieldError>{state?.errors?.name}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor={`description-${plan.id}`}>Description</Label>
          <Textarea id={`description-${plan.id}`} name="description" defaultValue={plan.description} className="min-h-[60px]" />
        </div>
        <div>
          <Label htmlFor={`monthlyPrice-${plan.id}`}>Monthly price</Label>
          <Input id={`monthlyPrice-${plan.id}`} name="monthlyPrice" type="number" step="0.01" min="0" defaultValue={plan.monthlyPrice} />
          <FieldError>{state?.errors?.monthlyPrice}</FieldError>
        </div>
        <div>
          <Label htmlFor={`annualPrice-${plan.id}`}>Annual price</Label>
          <Input id={`annualPrice-${plan.id}`} name="annualPrice" type="number" step="0.01" min="0" defaultValue={plan.annualPrice} />
          <FieldError>{state?.errors?.annualPrice}</FieldError>
        </div>
        <div>
          <Label htmlFor={`maxUsers-${plan.id}`}>Max users</Label>
          <Input id={`maxUsers-${plan.id}`} name="maxUsers" type="number" min="1" defaultValue={plan.maxUsers} />
          <FieldError>{state?.errors?.maxUsers}</FieldError>
        </div>
        <div>
          <Label htmlFor={`maxCustomers-${plan.id}`}>Max customers</Label>
          <Input id={`maxCustomers-${plan.id}`} name="maxCustomers" type="number" min="1" defaultValue={plan.maxCustomers} />
          <FieldError>{state?.errors?.maxCustomers}</FieldError>
        </div>
        <div>
          <Label htmlFor={`maxSites-${plan.id}`}>Max sites</Label>
          <Input id={`maxSites-${plan.id}`} name="maxSites" type="number" min="1" defaultValue={plan.maxSites} />
          <FieldError>{state?.errors?.maxSites}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor={`modules-${plan.id}`}>Available modules (comma separated)</Label>
          <Input
            id={`modules-${plan.id}`}
            name="modules"
            defaultValue={plan.modules.join(", ")}
            placeholder="customers, sites, reports, integrations"
          />
          <FieldError>{state?.errors?.modules}</FieldError>
        </div>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input type="checkbox" name="active" defaultChecked={plan.active} value="true" className="h-4 w-4" />
          Active
        </label>
      </div>
      {state && !state.ok && state.message ? (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      {state?.ok ? (
        <div className="mt-3">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : null}
      <div className="mt-4">
        <SubmitButton size="sm">Save plan</SubmitButton>
      </div>
    </form>
  );
}
