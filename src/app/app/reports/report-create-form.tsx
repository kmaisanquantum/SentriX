"use client";

import { useFormState } from "react-dom";
import { createReportAction } from "../actions";
import { Input, Label, Textarea, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function ReportCreateForm({ customers }: { customers: { id: string; name: string }[] }) {
  const [state, action] = useFormState(createReportAction, null);

  return (
    <form action={action}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="customerId">Customer *</Label>
          <Select id="customerId" name="customerId" required>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </Select>
          <FieldError>{state?.errors?.customerId}</FieldError>
        </div>
        <div>
          <Label htmlFor="title">Title *</Label>
          <Input id="title" name="title" required />
          <FieldError>{state?.errors?.title}</FieldError>
        </div>
        <div>
          <Label htmlFor="periodStart">Period start</Label>
          <Input id="periodStart" name="periodStart" type="date" />
          <FieldError>{state?.errors?.periodStart}</FieldError>
        </div>
        <div>
          <Label htmlFor="periodEnd">Period end</Label>
          <Input id="periodEnd" name="periodEnd" type="date" />
          <FieldError>{state?.errors?.periodEnd}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="summary">Summary</Label>
          <Textarea id="summary" name="summary" />
          <FieldError>{state?.errors?.summary}</FieldError>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="sharedWithCustomer" value="true" className="h-4 w-4" />
          Share with customer portal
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
        <SubmitButton size="sm">Create report</SubmitButton>
      </div>
    </form>
  );
}
