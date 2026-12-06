"use client";

import { useFormState } from "react-dom";
import { createCustomerAction } from "../actions";
import { Input, Label, Textarea, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function CustomerCreateForm() {
  const [state, action] = useFormState(createCustomerAction, null);
  const errors = state?.errors;

  return (
    <form action={action} noValidate>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-3">
          <Label htmlFor="name">Customer name *</Label>
          <Input id="name" name="name" required />
          <FieldError>{errors?.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="registrationNumber">Registration number</Label>
          <Input id="registrationNumber" name="registrationNumber" />
        </div>
        <div>
          <Label htmlFor="contactPerson">Contact person</Label>
          <Input id="contactPerson" name="contactPerson" />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" />
          <FieldError>{errors?.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" />
        </div>
        <div>
          <Label htmlFor="industry">Industry</Label>
          <Input id="industry" name="industry" />
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue="ACTIVE">
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <Label htmlFor="address">Address</Label>
          <Input id="address" name="address" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <Label htmlFor="serviceNotes">Service notes</Label>
          <Textarea id="serviceNotes" name="serviceNotes" />
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
        <p className="mb-1 text-sm font-medium text-slate-700">Customer portal user (optional)</p>
        <p className="mb-3 text-xs text-slate-500">
          Give the customer access to their own portal. They will receive an email invitation to set a password.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="portalUserName">Portal user name</Label>
            <Input id="portalUserName" name="portalUserName" />
            <FieldError>{errors?.portalUserName}</FieldError>
          </div>
          <div>
            <Label htmlFor="portalUserEmail">Portal user email</Label>
            <Input id="portalUserEmail" name="portalUserEmail" type="email" />
            <FieldError>{errors?.portalUserEmail}</FieldError>
          </div>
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
        <SubmitButton>Create customer</SubmitButton>
      </div>
    </form>
  );
}
