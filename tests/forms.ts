export function toFormData(fields: Record<string, string | undefined>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) fd.set(key, value);
  return fd;
}
