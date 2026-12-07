import { z } from "zod";

// Shared, reusable field rules.
const optionalText = (max = 200) =>
  z
    .string()
    .max(max)
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined));

export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters.")
  .max(200, "Password is too long.");
export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.");

// Checkboxes are absent from FormData when unchecked, so treat undefined/"" as false.
const checkboxSchema = z
  .union([
    z.literal("true"),
    z.literal("on"),
    z.literal("1"),
    z.literal("false"),
    z.literal(""),
    z.boolean(),
    z.undefined(),
  ])
  .transform((value) => value === true || value === "true" || value === "on" || value === "1");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export const setPasswordSchema = z
  .object({
    token: z.string().min(10, "This link is invalid."),
    type: z.enum(["INVITE", "RESET"]),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const registrationSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required.").max(160),
  registrationNumber: optionalText(80),
  country: z.string().trim().min(2, "Country is required.").max(80),
  province: optionalText(80),
  city: optionalText(80),
  address: optionalText(200),
  contactPerson: z.string().trim().min(2, "Contact person is required.").max(120),
  companyEmail: emailSchema,
  phone: optionalText(40),
  website: z
    .string()
    .max(200)
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined))
    .refine((v) => v === undefined || /^https?:\/\//.test(v), "Website must start with http:// or https://"),
  description: optionalText(2000),
  adminName: z.string().trim().min(2, "Your name is required.").max(120),
  adminEmail: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, "Company name is required.").max(160),
  registrationNumber: optionalText(80),
  country: z.string().trim().min(2, "Country is required.").max(80),
  province: optionalText(80),
  city: optionalText(80),
  address: optionalText(200),
  contactPerson: z.string().trim().min(2, "Contact person is required.").max(120),
  email: emailSchema,
  phone: optionalText(40),
  website: optionalText(200),
  description: optionalText(2000),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required.").max(160),
  registrationNumber: optionalText(80),
  contactPerson: optionalText(120),
  email: z
    .union([z.string().email("Enter a valid email address."), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)),
  phone: optionalText(40),
  address: optionalText(200),
  industry: optionalText(80),
  serviceNotes: optionalText(2000),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  portalUserEmail: z
    .union([z.string().email("Enter a valid email address."), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)),
  portalUserName: optionalText(120),
});

export const siteSchema = z.object({
  name: z.string().trim().min(2, "Site name is required.").max(160),
  reference: z.string().trim().min(1, "Reference is required.").max(60),
  customerId: z.string().uuid("Choose a customer."),
  category: optionalText(80),
  address: optionalText(200),
  province: optionalText(80),
  city: optionalText(80),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  contactPerson: optionalText(120),
  contactPhone: optionalText(40),
  description: optionalText(2000),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
});

export const inviteUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  email: emailSchema,
  roleKey: z.enum(["COMPANY_ADMIN", "OPERATIONS_MANAGER", "SUPERVISOR", "SECURITY_OFFICER"]),
});

const optionalDate = z
  .union([z.string().date(), z.literal("")])
  .optional()
  .transform((value) => (value ? new Date(value) : undefined));

export const reportSchema = z.object({
  customerId: z.string().uuid("Choose a customer."),
  title: z.string().trim().min(2, "Title is required.").max(160),
  summary: optionalText(4000),
  periodStart: optionalDate,
  periodEnd: optionalDate,
  sharedWithCustomer: checkboxSchema,
});

export const incidentSchema = z.object({
  customerId: z.string().uuid("Choose a customer."),
  siteId: z
    .union([z.string().uuid(), z.literal("")])
    .optional()
    .transform((value) => (value ? value : undefined)),
  title: z.string().trim().min(2, "Title is required.").max(160),
  description: optionalText(4000),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  status: z.enum(["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"]).default("OPEN"),
  occurredAt: optionalDate,
  sharedWithCustomer: checkboxSchema,
});

export const shareRecordSchema = z.object({
  id: z.string().uuid(),
  shared: checkboxSchema,
});

export const contactDetailsSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  phone: optionalText(40),
});

export const planSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  description: optionalText(400),
  monthlyPrice: z.coerce.number().min(0).max(1_000_000),
  annualPrice: z.coerce.number().min(0).max(10_000_000),
  maxUsers: z.coerce.number().int().min(1).max(1_000_000),
  maxCustomers: z.coerce.number().int().min(1).max(1_000_000),
  maxSites: z.coerce.number().int().min(1).max(1_000_000),
  modules: z
    .string()
    .max(500)
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((m) => m.trim().toLowerCase())
        .filter(Boolean),
    ),
  active: checkboxSchema,
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(160),
  body: z.string().trim().min(2, "Message is required.").max(4000),
  companyId: z
    .union([z.string().uuid(), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const settingsSchema = z.object({
  supportEmail: emailSchema,
  platformName: z.string().trim().min(2).max(80),
  allowRegistrations: checkboxSchema,
  maintenanceMode: checkboxSchema,
});

export const subscriptionChangeSchema = z.object({
  companyId: z.string().uuid(),
  planId: z.string().min(1),
  status: z.enum(["TRIAL", "ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"]),
  renewsAt: z
    .union([z.string().date(), z.literal("")])
    .optional()
    .transform((v) => (v ? v : undefined)) as unknown as z.ZodType<string | undefined>,
});
