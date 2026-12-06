"use client";

import { useFormState } from "react-dom";
import { inviteUserAction } from "../actions";
import { Input, Label, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function InviteUserForm({ roleOptions }: { roleOptions: { key: string; name: string }[] }) {
  const [state, action] = useFormState(inviteUserAction, null);
  const errors = state?.errors;

  return (
    <form action={action} noValidate>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="name">Name *</Label>
          <Input id="name" name="name" required />
          <FieldError>{errors?.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="email">Email *</Label>
          <Input id="email" name="email" type="email" required />
          <FieldError>{errors?.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="roleKey">Role *</Label>
          <Select id="roleKey" name="roleKey" defaultValue="SUPERVISOR">
            {roleOptions.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </Select>
          <FieldError>{errors?.roleKey}</FieldError>
        </div>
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
        <SubmitButton size="sm">Send invitation</SubmitButton>
      </div>
    </form>
  );
}
