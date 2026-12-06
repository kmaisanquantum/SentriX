"use client";

import { useFormState } from "react-dom";
import { forgotPasswordAction } from "../actions";
import { Input, Label, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function ForgotPasswordForm() {
  const [state, action] = useFormState(forgotPasswordAction, null);

  if (state?.ok) {
    return (
      <Alert tone="success" title="Check your inbox">
        {state.message}
      </Alert>
    );
  }

  return (
    <form action={action} noValidate>
      <div className="mb-4">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required />
        <FieldError>{state?.errors?.email}</FieldError>
      </div>
      {state && !state.ok && state.message ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      <SubmitButton className="w-full" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
    </form>
  );
}
