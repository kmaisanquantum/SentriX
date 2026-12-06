"use client";

import { useEffect, useId, useState } from "react";
import { useFormState } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useToast } from "@/components/ui/toast";
import { invitePortalUserAction, updateCustomerAction } from "../actions";

export type EditableCustomer = {
  id: string;
  name: string;
  registrationNumber: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  industry: string;
  serviceNotes: string;
  status: string;
};

export function EditCustomerButton({ customer }: { customer: EditableCustomer }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(updateCustomerAction, null);
  const { toast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: state.message ?? "Customer updated.", tone: "success" });
      setOpen(false);
    }
  }, [state, toast]);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Edit ${customer.name}`} className="max-w-2xl">
        <form action={action} noValidate>
          <input type="hidden" name="customerId" value={customer.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor={`name-${customer.id}`}>Name *</Label>
              <Input id={`name-${customer.id}`} name="name" defaultValue={customer.name} required />
              <FieldError>{state?.errors?.name}</FieldError>
            </div>
            <div>
              <Label htmlFor={`reg-${customer.id}`}>Registration number</Label>
              <Input id={`reg-${customer.id}`} name="registrationNumber" defaultValue={customer.registrationNumber} />
            </div>
            <div>
              <Label htmlFor={`cp-${customer.id}`}>Contact person</Label>
              <Input id={`cp-${customer.id}`} name="contactPerson" defaultValue={customer.contactPerson} />
            </div>
            <div>
              <Label htmlFor={`email-${customer.id}`}>Email</Label>
              <Input id={`email-${customer.id}`} name="email" type="email" defaultValue={customer.email} />
              <FieldError>{state?.errors?.email}</FieldError>
            </div>
            <div>
              <Label htmlFor={`phone-${customer.id}`}>Phone</Label>
              <Input id={`phone-${customer.id}`} name="phone" defaultValue={customer.phone} />
            </div>
            <div>
              <Label htmlFor={`industry-${customer.id}`}>Industry</Label>
              <Input id={`industry-${customer.id}`} name="industry" defaultValue={customer.industry} />
            </div>
            <div>
              <Label htmlFor={`status-${customer.id}`}>Status</Label>
              <Select id={`status-${customer.id}`} name="status" defaultValue={customer.status}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`address-${customer.id}`}>Address</Label>
              <Input id={`address-${customer.id}`} name="address" defaultValue={customer.address} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`notes-${customer.id}`}>Service notes</Label>
              <Textarea id={`notes-${customer.id}`} name="serviceNotes" defaultValue={customer.serviceNotes} />
            </div>
          </div>

          {state && !state.ok && state.message ? (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton>Save changes</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function InvitePortalUserButton({ customerId, customerName }: { customerId: string; customerName: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(invitePortalUserAction, null);
  const { toast } = useToast();
  const uid = useId();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: state.message ?? "Invitation sent.", tone: "success" });
      setOpen(false);
    }
  }, [state, toast]);

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Add portal user
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Add portal user to ${customerName}`}
        description="They will see only this customer's data, and receive an email to set a password."
      >
        <form action={action} noValidate>
          <input type="hidden" name="customerId" value={customerId} />
          <div className="grid gap-3">
            <div>
              <Label htmlFor={`pu-name-${uid}`}>Name *</Label>
              <Input id={`pu-name-${uid}`} name="name" required />
              <FieldError>{state?.errors?.name}</FieldError>
            </div>
            <div>
              <Label htmlFor={`pu-email-${uid}`}>Email *</Label>
              <Input id={`pu-email-${uid}`} name="email" type="email" required />
              <FieldError>{state?.errors?.email}</FieldError>
            </div>
            <div>
              <Label htmlFor={`pu-role-${uid}`}>Portal role</Label>
              <Select id={`pu-role-${uid}`} name="roleKey" defaultValue="CUSTOMER_ADMIN">
                <option value="CUSTOMER_ADMIN">Customer Administrator</option>
                <option value="CUSTOMER_VIEWER">Customer Viewer</option>
              </Select>
            </div>
          </div>

          {state && !state.ok && state.message ? (
            <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.message}</p>
          ) : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button variant="outline" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton>Send invitation</SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
