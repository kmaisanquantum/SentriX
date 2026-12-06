"use client";

import { useFormState } from "react-dom";
import { createSiteAction } from "../actions";
import { Input, Label, Textarea, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export type CustomerOption = { id: string; name: string };

export function SiteCreateForm({ customers }: { customers: CustomerOption[] }) {
  const [state, action] = useFormState(createSiteAction, null);
  const errors = state?.errors;

  return (
    <form action={action} noValidate>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label htmlFor="name">Site name *</Label>
          <Input id="name" name="name" required />
          <FieldError>{errors?.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="reference">Reference *</Label>
          <Input id="reference" name="reference" placeholder="SITE-001" required />
          <FieldError>{errors?.reference}</FieldError>
        </div>
        <div>
          <Label htmlFor="customerId">Customer *</Label>
          <Select id="customerId" name="customerId" required defaultValue="">
            <option value="" disabled>
              Choose a customer
            </option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <FieldError>{errors?.customerId}</FieldError>
        </div>
        <div>
          <Label htmlFor="category">Category</Label>
          <Input id="category" name="category" placeholder="Retail, Warehouse…" />
        </div>
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" />
        </div>
        <div>
          <Label htmlFor="province">Province / State</Label>
          <Input id="province" name="province" />
        </div>
        <div>
          <Label htmlFor="latitude">Latitude</Label>
          <Input id="latitude" name="latitude" type="number" step="any" min="-90" max="90" placeholder="-26.2041" />
          <FieldError>{errors?.latitude}</FieldError>
        </div>
        <div>
          <Label htmlFor="longitude">Longitude</Label>
          <Input id="longitude" name="longitude" type="number" step="any" min="-180" max="180" placeholder="28.0473" />
          <FieldError>{errors?.longitude}</FieldError>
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
        <div>
          <Label htmlFor="contactPerson">Contact person</Label>
          <Input id="contactPerson" name="contactPerson" />
        </div>
        <div>
          <Label htmlFor="contactPhone">Contact phone</Label>
          <Input id="contactPhone" name="contactPhone" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" />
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
        <SubmitButton>Create site</SubmitButton>
      </div>
    </form>
  );
}
