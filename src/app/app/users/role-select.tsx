"use client";

import { useState, useTransition } from "react";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { updateUserRoleAction } from "../actions";

export function RoleSelect({
  userId,
  roleKey,
  options,
}: {
  userId: string;
  roleKey: string;
  options: { key: string; name: string }[];
}) {
  const [value, setValue] = useState(roleKey);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  function change(next: string) {
    const previous = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateUserRoleAction({ userId, roleKey: next });
      if (result.ok) {
        toast({ title: result.message ?? "Role updated.", tone: "success" });
      } else {
        setValue(previous);
        toast({ title: result.message ?? "Could not update role.", tone: "error" });
      }
    });
  }

  return (
    <Select
      aria-label="Role"
      className="h-8 w-44 text-xs"
      value={value}
      disabled={pending}
      onChange={(e) => change(e.target.value)}
    >
      {options.map((r) => (
        <option key={r.key} value={r.key}>
          {r.name}
        </option>
      ))}
    </Select>
  );
}
