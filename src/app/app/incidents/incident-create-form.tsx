"use client";

import { useState } from "react";
import { useFormState } from "react-dom";
import { createIncidentAction } from "../actions";
import { Input, Label, Textarea, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function IncidentCreateForm({
  customers,
  sites,
}: {
  customers: { id: string; name: string }[];
  sites: { id: string; name: string; customerId: string }[];
}) {
  const [state, action] = useFormState(createIncidentAction, null);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const customerSites = sites.filter((site) => site.customerId === customerId);

  return (
    <form action={action}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="customerId">Customer *</Label>
          <Select
            id="customerId"
            name="customerId"
            required
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
          >
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </Select>
          <FieldError>{state?.errors?.customerId}</FieldError>
        </div>
        <div>
          <Label htmlFor="siteId">Site</Label>
          <Select id="siteId" name="siteId" defaultValue="">
            <option value="">No specific site</option>
            {customerSites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </Select>
          <FieldError>{state?.errors?.siteId}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="title">Title *</Label>
          <Input id="title" name="title" required />
          <FieldError>{state?.errors?.title}</FieldError>
        </div>
        <div>
          <Label htmlFor="severity">Severity</Label>
          <Select id="severity" name="severity" defaultValue="MEDIUM">
            {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((severity) => (
              <option key={severity} value={severity}>
                {severity}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="status">Status</Label>
          <Select id="status" name="status" defaultValue="OPEN">
            {["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"].map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="occurredAt">Occurred on</Label>
          <Input id="occurredAt" name="occurredAt" type="date" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" name="description" />
          <FieldError>{state?.errors?.description}</FieldError>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="sharedWithCustomer" value="true" className="h-4 w-4" />
          Share with customer portal
        </label>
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
        <SubmitButton size="sm">Record incident</SubmitButton>
      </div>
    </form>
  );
}
