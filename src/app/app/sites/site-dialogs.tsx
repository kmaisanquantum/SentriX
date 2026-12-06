"use client";

import { useEffect, useState } from "react";
import { useFormState } from "react-dom";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea, FieldError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useToast } from "@/components/ui/toast";
import { updateSiteAction } from "../actions";
import type { CustomerOption } from "./site-create-form";

export type EditableSite = {
  id: string;
  name: string;
  reference: string;
  customerId: string;
  category: string;
  address: string;
  province: string;
  city: string;
  latitude: string;
  longitude: string;
  contactPerson: string;
  contactPhone: string;
  description: string;
  status: string;
};

export function EditSiteButton({ site, customers }: { site: EditableSite; customers: CustomerOption[] }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useFormState(updateSiteAction, null);
  const { toast } = useToast();

  useEffect(() => {
    if (state?.ok) {
      toast({ title: state.message ?? "Site updated.", tone: "success" });
      setOpen(false);
    }
  }, [state, toast]);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={`Edit ${site.name}`} className="max-w-2xl">
        <form action={action} noValidate>
          <input type="hidden" name="siteId" value={site.id} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`name-${site.id}`}>Site name *</Label>
              <Input id={`name-${site.id}`} name="name" defaultValue={site.name} required />
              <FieldError>{state?.errors?.name}</FieldError>
            </div>
            <div>
              <Label htmlFor={`ref-${site.id}`}>Reference *</Label>
              <Input id={`ref-${site.id}`} name="reference" defaultValue={site.reference} required />
              <FieldError>{state?.errors?.reference}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`cust-${site.id}`}>Customer *</Label>
              <Select id={`cust-${site.id}`} name="customerId" defaultValue={site.customerId} required>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <FieldError>{state?.errors?.customerId}</FieldError>
            </div>
            <div>
              <Label htmlFor={`cat-${site.id}`}>Category</Label>
              <Input id={`cat-${site.id}`} name="category" defaultValue={site.category} />
            </div>
            <div>
              <Label htmlFor={`city-${site.id}`}>City</Label>
              <Input id={`city-${site.id}`} name="city" defaultValue={site.city} />
            </div>
            <div>
              <Label htmlFor={`lat-${site.id}`}>Latitude</Label>
              <Input id={`lat-${site.id}`} name="latitude" type="number" step="any" min="-90" max="90" defaultValue={site.latitude} />
              <FieldError>{state?.errors?.latitude}</FieldError>
            </div>
            <div>
              <Label htmlFor={`lng-${site.id}`}>Longitude</Label>
              <Input id={`lng-${site.id}`} name="longitude" type="number" step="any" min="-180" max="180" defaultValue={site.longitude} />
              <FieldError>{state?.errors?.longitude}</FieldError>
            </div>
            <div>
              <Label htmlFor={`status-${site.id}`}>Status</Label>
              <Select id={`status-${site.id}`} name="status" defaultValue={site.status}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`addr-${site.id}`}>Address</Label>
              <Input id={`addr-${site.id}`} name="address" defaultValue={site.address} />
            </div>
            <div>
              <Label htmlFor={`cp-${site.id}`}>Contact person</Label>
              <Input id={`cp-${site.id}`} name="contactPerson" defaultValue={site.contactPerson} />
            </div>
            <div>
              <Label htmlFor={`cph-${site.id}`}>Contact phone</Label>
              <Input id={`cph-${site.id}`} name="contactPhone" defaultValue={site.contactPhone} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`desc-${site.id}`}>Description</Label>
              <Textarea id={`desc-${site.id}`} name="description" defaultValue={site.description} />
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
