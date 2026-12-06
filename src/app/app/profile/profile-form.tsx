"use client";

import { useFormState } from "react-dom";
import { updateCompanyProfileAction } from "../actions";
import { Input, Label, Textarea, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export type CompanyProfileDefaults = {
  name: string;
  registrationNumber: string;
  country: string;
  province: string;
  city: string;
  address: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string;
  description: string;
};

export function CompanyProfileForm({ defaults }: { defaults: CompanyProfileDefaults }) {
  const [state, action] = useFormState(updateCompanyProfileAction, null);
  const errors = state?.errors;

  return (
    <form action={action} encType="multipart/form-data" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="name">Company name *</Label>
          <Input id="name" name="name" defaultValue={defaults.name} required />
          <FieldError>{errors?.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="registrationNumber">Registration number</Label>
          <Input id="registrationNumber" name="registrationNumber" defaultValue={defaults.registrationNumber} />
        </div>
        <div>
          <Label htmlFor="contactPerson">Contact person *</Label>
          <Input id="contactPerson" name="contactPerson" defaultValue={defaults.contactPerson} required />
          <FieldError>{errors?.contactPerson}</FieldError>
        </div>
        <div>
          <Label htmlFor="email">Email *</Label>
          <Input id="email" name="email" type="email" defaultValue={defaults.email} required />
          <FieldError>{errors?.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={defaults.phone} />
        </div>
        <div>
          <Label htmlFor="country">Country *</Label>
          <Input id="country" name="country" defaultValue={defaults.country} required />
          <FieldError>{errors?.country}</FieldError>
        </div>
        <div>
          <Label htmlFor="province">Province / State</Label>
          <Input id="province" name="province" defaultValue={defaults.province} />
        </div>
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" defaultValue={defaults.city} />
        </div>
        <div>
          <Label htmlFor="address">Address</Label>
          <Input id="address" name="address" defaultValue={defaults.address} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="website">Website</Label>
          <Input id="website" name="website" defaultValue={defaults.website} placeholder="https://" />
          <FieldError>{errors?.website}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" defaultValue={defaults.description} />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="logo">Replace logo (PNG, JPEG or WebP, max 2 MB)</Label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm"
          />
          <FieldError>{errors?.logo}</FieldError>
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
        <SubmitButton>Save profile</SubmitButton>
      </div>
    </form>
  );
}
