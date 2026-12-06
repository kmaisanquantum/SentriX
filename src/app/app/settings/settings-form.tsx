"use client";

import { useFormState } from "react-dom";
import { updateCompanySettingsAction } from "../actions";
import { Input, Label, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function CompanySettingsForm({
  defaults,
}: {
  defaults: { email: string; phone: string; website: string };
}) {
  const [state, action] = useFormState(updateCompanySettingsAction, null);
  const errors = state?.errors;

  return (
    <form action={action} noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="email">Company email *</Label>
          <Input id="email" name="email" type="email" defaultValue={defaults.email} required />
          <FieldError>{errors?.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={defaults.phone} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" defaultValue={defaults.website} placeholder="https://" />
          <FieldError>{errors?.website}</FieldError>
        </div>
      </div>

      {state && !state.ok && state.message ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      {state?.ok ? (
        <div className="mt-4">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : null}

      <div className="mt-6">
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </form>
  );
}
