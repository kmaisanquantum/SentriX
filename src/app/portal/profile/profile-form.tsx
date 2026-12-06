"use client";

import { useFormState } from "react-dom";
import { updateContactDetails } from "../actions";
import { Input, Label, FieldError, FormRow } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function ProfileForm({ defaultName, defaultPhone }: { defaultName: string; defaultPhone: string }) {
  const [state, action] = useFormState(updateContactDetails, null);

  return (
    <form action={action} noValidate>
      <FormRow>
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" defaultValue={defaultName} required />
        <FieldError>{state?.errors?.name}</FieldError>
      </FormRow>
      <FormRow>
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" type="tel" defaultValue={defaultPhone} />
        <FieldError>{state?.errors?.phone}</FieldError>
      </FormRow>

      {state && !state.ok && state.message ? (
        <div className="mb-4">
          <Alert tone="error">{state.message}</Alert>
        </div>
      ) : null}
      {state?.ok && state.message ? (
        <div className="mb-4">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : null}

      <SubmitButton pendingLabel="Saving…">Save details</SubmitButton>
    </form>
  );
}
