"use client";

import { useFormState } from "react-dom";
import { updateSettingsAction } from "../actions";
import { Input, Label, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function SettingsForm({
  settings,
}: {
  settings: { platformName: string; supportEmail: string; allowRegistrations: boolean; maintenanceMode: boolean };
}) {
  const [state, action] = useFormState(updateSettingsAction, null);

  return (
    <form action={action}>
      <div className="mb-3">
        <Label htmlFor="platformName">Platform name</Label>
        <Input id="platformName" name="platformName" defaultValue={settings.platformName} required />
        <FieldError>{state?.errors?.platformName}</FieldError>
      </div>
      <div className="mb-3">
        <Label htmlFor="supportEmail">Support email</Label>
        <Input id="supportEmail" name="supportEmail" type="email" defaultValue={settings.supportEmail} required />
        <FieldError>{state?.errors?.supportEmail}</FieldError>
      </div>
      <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="allowRegistrations" value="true" defaultChecked={settings.allowRegistrations} className="h-4 w-4" />
        Allow new company registrations
      </label>
      <label className="mb-4 flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="maintenanceMode" value="true" defaultChecked={settings.maintenanceMode} className="h-4 w-4" />
        Maintenance mode banner
      </label>
      {state && !state.ok && state.message ? (
        <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      {state?.ok ? (
        <div className="mb-3">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : null}
      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}
