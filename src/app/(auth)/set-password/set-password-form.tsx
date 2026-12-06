"use client";

import { useFormState } from "react-dom";
import { setPasswordAction } from "../actions";
import { Input, Label, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export function SetPasswordForm({ token, type }: { token: string; type: "INVITE" | "RESET" }) {
  const [state, action] = useFormState(setPasswordAction, null);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="type" value={type} />
      <div className="mb-4">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
        <FieldError>{state?.errors?.password}</FieldError>
      </div>
      <div className="mb-4">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
        <FieldError>{state?.errors?.confirmPassword}</FieldError>
      </div>
      {state && !state.ok && state.message ? (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      <SubmitButton className="w-full" pendingLabel="Saving…">
        Set password
      </SubmitButton>
    </form>
  );
}
