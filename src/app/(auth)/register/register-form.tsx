"use client";

import { useFormState } from "react-dom";
import { registerCompany } from "../actions";
import { Input, Label, Textarea, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

function err(errors: Record<string, string[]> | undefined, key: string) {
  return errors?.[key];
}

export function RegisterForm() {
  const [state, action] = useFormState(registerCompany, null);

  if (state?.ok) {
    return (
      <Alert tone="success" title="Application received">
        {state.message}
      </Alert>
    );
  }

  const errors = state?.errors;

  return (
    <form action={action} encType="multipart/form-data" noValidate>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Company details</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="companyName">Company name *</Label>
          <Input id="companyName" name="companyName" required />
          <FieldError>{err(errors, "companyName")}</FieldError>
        </div>
        <div>
          <Label htmlFor="registrationNumber">Registration number</Label>
          <Input id="registrationNumber" name="registrationNumber" />
        </div>
        <div>
          <Label htmlFor="industry">Industry</Label>
          <Input id="industry" name="industry" placeholder="Security services" disabled />
        </div>
        <div>
          <Label htmlFor="country">Country *</Label>
          <Input id="country" name="country" required defaultValue="South Africa" />
          <FieldError>{err(errors, "country")}</FieldError>
        </div>
        <div>
          <Label htmlFor="province">Province / State</Label>
          <Input id="province" name="province" />
        </div>
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" />
        </div>
        <div>
          <Label htmlFor="address">Address</Label>
          <Input id="address" name="address" />
        </div>
        <div>
          <Label htmlFor="contactPerson">Contact person *</Label>
          <Input id="contactPerson" name="contactPerson" required />
          <FieldError>{err(errors, "contactPerson")}</FieldError>
        </div>
        <div>
          <Label htmlFor="companyEmail">Company email *</Label>
          <Input id="companyEmail" name="companyEmail" type="email" required />
          <FieldError>{err(errors, "companyEmail")}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" />
        </div>
        <div>
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" placeholder="https://" />
          <FieldError>{err(errors, "website")}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="logo">Company logo (PNG, JPEG or WebP, max 2 MB)</Label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm"
          />
          <FieldError>{err(errors, "logo")}</FieldError>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Your administrator account
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="adminName">Your name *</Label>
          <Input id="adminName" name="adminName" required />
          <FieldError>{err(errors, "adminName")}</FieldError>
        </div>
        <div>
          <Label htmlFor="adminEmail">Your email *</Label>
          <Input id="adminEmail" name="adminEmail" type="email" required />
          <FieldError>{err(errors, "adminEmail")}</FieldError>
        </div>
        <div>
          <Label htmlFor="password">Password *</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
          <FieldError>{err(errors, "password")}</FieldError>
        </div>
        <div>
          <Label htmlFor="confirmPassword">Confirm password *</Label>
          <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
          <FieldError>{err(errors, "confirmPassword")}</FieldError>
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">Passwords must be at least 12 characters.</p>

      {state && !state.ok && state.message ? (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}

      <div className="mt-6">
        <SubmitButton pendingLabel="Submitting…">Submit registration</SubmitButton>
      </div>
    </form>
  );
}
