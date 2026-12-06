"use client";

import { useFormState } from "react-dom";
import { createAnnouncementAction } from "../actions";
import { Input, Label, Textarea, Select, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/empty-state";

export function AnnouncementForm({ companies }: { companies: { id: string; name: string }[] }) {
  const [state, action] = useFormState(createAnnouncementAction, null);

  return (
    <form action={action}>
      <div className="mb-3">
        <Label htmlFor="title">Title</Label>
        <Input id="title" name="title" required />
        <FieldError>{state?.errors?.title}</FieldError>
      </div>
      <div className="mb-3">
        <Label htmlFor="body">Message</Label>
        <Textarea id="body" name="body" required />
        <FieldError>{state?.errors?.body}</FieldError>
      </div>
      <div className="mb-3">
        <Label htmlFor="companyId">Audience</Label>
        <Select id="companyId" name="companyId" defaultValue="">
          <option value="">All companies (platform-wide)</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      {state && !state.ok && state.message ? (
        <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
      ) : null}
      {state?.ok ? (
        <div className="mb-3">
          <Alert tone="success">{state.message}</Alert>
        </div>
      ) : null}
      <SubmitButton>Publish announcement</SubmitButton>
    </form>
  );
}
