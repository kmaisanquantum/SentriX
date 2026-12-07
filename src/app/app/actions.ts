"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant, scoped, can, type Actor } from "@/lib/tenant";
import { isCompanyRole, type PermissionKey } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";
import { companyNotificationWhere, notify } from "@/lib/notifications";
import { enforceLimit, hasModule } from "@/lib/subscription";
import { saveUpload, deleteUpload } from "@/lib/upload";
import { createInviteToken } from "@/lib/tokens";
import { sendInvitationEmail } from "@/lib/email";
import { ForbiddenError, ValidationError, errorMessage } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import {
  companyProfileSchema,
  customerSchema,
  incidentSchema,
  reportSchema,
  shareRecordSchema,
  siteSchema,
  inviteUserSchema,
} from "@/lib/validation";
import { runAction, type ActionResult, type FormState } from "@/lib/action";

const companySettingsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: z
    .string()
    .max(40)
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined)),
  website: z
    .string()
    .max(200)
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined))
    .refine((v) => v === undefined || /^https?:\/\//.test(v), "Website must start with http:// or https://"),
});

const portalUserSchema = z.object({
  customerId: z.string().uuid(),
  name: z.string().trim().min(2, "Name is required.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  roleKey: z.enum(["CUSTOMER_ADMIN", "CUSTOMER_VIEWER"]).default("CUSTOMER_ADMIN"),
});

function zodState(error: z.ZodError): FormState {
  const flat = error.flatten();
  return { ok: false, message: "Please fix the highlighted fields.", errors: flat.fieldErrors as Record<string, string[]> };
}

// Tenant + permission guard used by every workspace mutation.
async function requireCompanyPermission(permission: PermissionKey): Promise<Actor> {
  const actor = await requireTenant();
  if (!can(actor, permission)) throw new ForbiddenError("You do not have permission to perform this action.");
  return actor;
}

async function requireModule(companyId: string, module: string): Promise<void> {
  if (!(await hasModule(companyId, module))) {
    throw new ForbiddenError(`Your current plan does not include the ${module} module. Upgrade your plan to continue.`);
  }
}

async function uniqueCompanySlug(base: string): Promise<string> {
  const root = slugify(base) || "company";
  let slug = root;
  let n = 1;
  while (await prisma.company.findUnique({ where: { slug } })) slug = `${root}-${n++}`;
  return slug;
}

/* ------------------------------------------------------------------ Company profile */

export async function updateCompanyProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let actor: Actor;
  try {
    actor = await requireCompanyPermission("company:write");
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
  const scope = scoped(actor);

  const parsed = companyProfileSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return zodState(parsed.error);
  const data = parsed.data;

  let logoPath: string | undefined;
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    try {
      logoPath = (await saveUpload(logo)).relPath;
    } catch (error) {
      return { ok: false, errors: { logo: [errorMessage(error)] }, message: errorMessage(error) };
    }
  }

  const company = await prisma.company.findUniqueOrThrow({ where: { id: scope.companyId } });
  const slug = data.name !== company.name ? await uniqueCompanySlug(data.name) : company.slug;

  await prisma.company.update({
    where: { id: scope.companyId },
    data: {
      slug,
      name: data.name,
      registrationNumber: data.registrationNumber,
      country: data.country,
      province: data.province,
      city: data.city,
      address: data.address,
      contactPerson: data.contactPerson,
      email: data.email,
      phone: data.phone,
      website: data.website,
      description: data.description,
      ...(logoPath ? { logoPath } : {}),
    },
  });

  if (logoPath && company.logoPath && company.logoPath !== logoPath) {
    await deleteUpload(company.logoPath);
  }

  await recordAudit({
    userId: actor.userId,
    companyId: scope.companyId,
    action: "company.profile.updated",
    entityType: "Company",
    entityId: scope.companyId,
  });
  revalidatePath("/app/profile");
  revalidatePath("/app");
  return { ok: true, message: "Company profile updated." };
}

export async function updateCompanySettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("company:write");
    const parsed = companySettingsSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    await prisma.company.update({
      where: { id: actor.companyId! },
      data: { email: parsed.data.email, phone: parsed.data.phone ?? null, website: parsed.data.website ?? null },
    });
    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "company.settings.updated",
      entityType: "Company",
      entityId: actor.companyId,
    });
    revalidatePath("/app/settings");
    return { ok: true, message: "Settings saved." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

/* ------------------------------------------------------------------ Users */

export async function inviteUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("users:write");
    const parsed = inviteUserSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const { name, email, roleKey } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && !existing.deletedAt) {
      return { ok: false, errors: { email: ["A user with this email already exists."] }, message: "Please use a different email." };
    }

    await enforceLimit(actor.companyId!, "users");

    const role = await prisma.role.findUniqueOrThrow({ where: { key: roleKey } });
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email },
        update: { name, deletedAt: null },
        create: { email, name, status: "INVITED" },
      });
      await tx.companyMembership.upsert({
        where: { userId_companyId: { userId: user.id, companyId: actor.companyId! } },
        update: { roleId: role.id },
        create: { userId: user.id, companyId: actor.companyId!, roleId: role.id },
      });
    });

    const created = await prisma.user.findUniqueOrThrow({ where: { email } });
    const token = await createInviteToken(created.id);
    await sendInvitationEmail(email, name, token, actor.companyName ?? undefined);
    await notify({
      companyId: actor.companyId,
      userId: created.id,
      type: "user.invited",
      title: "You have been invited to SentriX",
      body: `Set your password to join ${actor.companyName ?? "your company"}.`,
    });
    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "user.invited",
      entityType: "User",
      entityId: created.id,
      metadata: { email, roleKey },
    });
    revalidatePath("/app/users");
    return { ok: true, message: `Invitation sent to ${email}.` };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function updateUserRoleAction(fields: { userId: string; roleKey: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("users:write");
    const scope = scoped(actor);
    const membership = await scope.member(fields.userId);
    if (!isCompanyRole(fields.roleKey)) throw new ValidationError("Choose a valid company role.");
    const role = await prisma.role.findUniqueOrThrow({ where: { key: fields.roleKey } });
    await prisma.companyMembership.update({ where: { id: membership.id }, data: { roleId: role.id } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "user.role.changed",
      entityType: "User",
      entityId: fields.userId,
      metadata: { roleKey: fields.roleKey },
    });
    revalidatePath("/app/users");
  }, "Role updated.");
}

export async function suspendUserAction(fields: { userId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("users:write");
    if (fields.userId === actor.userId) throw new ValidationError("You cannot suspend your own account.");
    const scope = scoped(actor);
    const membership = await scope.member(fields.userId);
    if (membership.role.key === "COMPANY_ADMIN") {
      const admins = await prisma.companyMembership.count({
        where: { companyId: scope.companyId, role: { key: "COMPANY_ADMIN" }, user: { status: "ACTIVE" } },
      });
      if (admins <= 1) throw new ValidationError("At least one active company administrator is required.");
    }
    await prisma.user.update({ where: { id: fields.userId }, data: { status: "SUSPENDED" } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "user.suspended",
      entityType: "User",
      entityId: fields.userId,
    });
    revalidatePath("/app/users");
  }, "User suspended.");
}

export async function activateUserAction(fields: { userId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("users:write");
    const scope = scoped(actor);
    await scope.member(fields.userId);
    await prisma.user.update({ where: { id: fields.userId }, data: { status: "ACTIVE" } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "user.activated",
      entityType: "User",
      entityId: fields.userId,
    });
    revalidatePath("/app/users");
  }, "User activated.");
}

export async function resendInviteAction(fields: { userId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("users:write");
    const scope = scoped(actor);
    const membership = await scope.member(fields.userId);
    if (membership.user.status !== "INVITED") throw new ValidationError("This user has already accepted their invitation.");
    const token = await createInviteToken(fields.userId);
    await sendInvitationEmail(membership.user.email, membership.user.name, token, actor.companyName ?? undefined);
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "user.invite.resent",
      entityType: "User",
      entityId: fields.userId,
    });
  }, "Invitation re-sent.");
}

/* ------------------------------------------------------------------ Customers */

export async function createCustomerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("customers:write");
    const parsed = customerSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;

    if (data.portalUserEmail && !data.portalUserName) {
      return { ok: false, errors: { portalUserName: ["Enter the portal user's name."] }, message: "Please fix the highlighted fields." };
    }

    await enforceLimit(actor.companyId!, "customers");

    const customer = await prisma.customer.create({
      data: {
        companyId: actor.companyId!,
        name: data.name,
        registrationNumber: data.registrationNumber,
        contactPerson: data.contactPerson,
        email: data.email,
        phone: data.phone,
        address: data.address,
        industry: data.industry,
        serviceNotes: data.serviceNotes,
        status: data.status,
      },
    });

    if (data.portalUserEmail && data.portalUserName) {
      await invitePortalUserInternal(actor, customer.id, data.portalUserName, data.portalUserEmail, "CUSTOMER_ADMIN");
    }

    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "customer.created",
      entityType: "Customer",
      entityId: customer.id,
      metadata: { name: customer.name },
    });
    revalidatePath("/app/customers");
    revalidatePath("/app");
    return { ok: true, message: "Customer created." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function updateCustomerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("customers:write");
    const customerId = String(formData.get("customerId") ?? "");
    if (!customerId) return { ok: false, message: "Customer not specified." };
    const scope = scoped(actor);
    await scope.customer(customerId); // ownership assertion

    const parsed = customerSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;

    await prisma.customer.update({
      where: { id: customerId },
      data: {
        name: data.name,
        registrationNumber: data.registrationNumber,
        contactPerson: data.contactPerson,
        email: data.email,
        phone: data.phone,
        address: data.address,
        industry: data.industry,
        serviceNotes: data.serviceNotes,
        status: data.status,
      },
    });
    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "customer.updated",
      entityType: "Customer",
      entityId: customerId,
    });
    revalidatePath("/app/customers");
    return { ok: true, message: "Customer updated." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function deleteCustomerAction(fields: { customerId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("customers:write");
    const scope = scoped(actor);
    await scope.customer(fields.customerId);
    const now = new Date();
    await prisma.$transaction([
      prisma.site.updateMany({ where: { customerId: fields.customerId, companyId: scope.companyId }, data: { deletedAt: now } }),
      prisma.customer.update({ where: { id: fields.customerId }, data: { deletedAt: now } }),
    ]);
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "customer.deleted",
      entityType: "Customer",
      entityId: fields.customerId,
    });
    revalidatePath("/app/customers");
    revalidatePath("/app");
  }, "Customer removed.");
}

export async function invitePortalUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("customers:write");
    const parsed = portalUserSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const scope = scoped(actor);
    await scope.customer(parsed.data.customerId); // ownership assertion
    await invitePortalUserInternal(actor, parsed.data.customerId, parsed.data.name, parsed.data.email, parsed.data.roleKey);
    revalidatePath("/app/customers");
    return { ok: true, message: `Portal access sent to ${parsed.data.email}.` };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

// Shared: creates an invited customer-portal user linked to one customer of the actor's company.
async function invitePortalUserInternal(
  actor: Actor,
  customerId: string,
  name: string,
  email: string,
  roleKey: "CUSTOMER_ADMIN" | "CUSTOMER_VIEWER",
): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !existing.deletedAt) {
    const linked = await prisma.customerUser.findFirst({ where: { userId: existing.id, companyId: actor.companyId! } });
    if (linked) throw new ValidationError("That portal user is already linked to a customer.");
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { key: roleKey } });
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, deletedAt: null },
    create: { email, name, status: "INVITED" },
  });
  await prisma.customerUser.upsert({
    where: { userId_customerId: { userId: user.id, customerId } },
    update: { roleId: role.id },
    create: { userId: user.id, customerId, companyId: actor.companyId!, roleId: role.id },
  });
  const token = await createInviteToken(user.id);
  await sendInvitationEmail(email, name, token, actor.companyName ?? undefined);
  await notify({
    companyId: actor.companyId,
    userId: user.id,
    type: "portal_user.invited",
    title: "Your customer portal access",
    body: `Set your password to access the ${actor.companyName ?? "customer"} portal.`,
  });
  await recordAudit({
    userId: actor.userId,
    companyId: actor.companyId,
    action: "portal_user.invited",
    entityType: "User",
    entityId: user.id,
    metadata: { customerId, roleKey },
  });
}

/* ------------------------------------------------------------------ Sites */

export async function createSiteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("sites:write");
    const parsed = siteSchema.safeParse(siteSource(formData));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;
    const scope = scoped(actor);
    await scope.customer(data.customerId); // ownership assertion — site's customer must belong to this company

    await enforceLimit(actor.companyId!, "sites");

    const duplicate = await prisma.site.findFirst({ where: { companyId: actor.companyId!, reference: data.reference, deletedAt: null } });
    if (duplicate) return { ok: false, errors: { reference: ["A site with this reference already exists."] }, message: "Please fix the highlighted fields." };

    const site = await prisma.site.create({
      data: {
        companyId: actor.companyId!,
        customerId: data.customerId,
        name: data.name,
        reference: data.reference,
        category: data.category,
        address: data.address,
        province: data.province,
        city: data.city,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        contactPerson: data.contactPerson,
        contactPhone: data.contactPhone,
        description: data.description,
        status: data.status,
      },
    });
    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "site.created",
      entityType: "Site",
      entityId: site.id,
      metadata: { reference: site.reference },
    });
    revalidatePath("/app/sites");
    revalidatePath("/app");
    return { ok: true, message: "Site created." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function updateSiteAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("sites:write");
    const siteId = String(formData.get("siteId") ?? "");
    if (!siteId) return { ok: false, message: "Site not specified." };
    const scope = scoped(actor);
    await scope.site(siteId); // ownership assertion

    const parsed = siteSchema.safeParse(siteSource(formData));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;
    await scope.customer(data.customerId);

    const duplicate = await prisma.site.findFirst({
      where: { companyId: actor.companyId!, reference: data.reference, deletedAt: null, NOT: { id: siteId } },
    });
    if (duplicate) return { ok: false, errors: { reference: ["A site with this reference already exists."] }, message: "Please fix the highlighted fields." };

    await prisma.site.update({
      where: { id: siteId },
      data: {
        customerId: data.customerId,
        name: data.name,
        reference: data.reference,
        category: data.category,
        address: data.address,
        province: data.province,
        city: data.city,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        contactPerson: data.contactPerson,
        contactPhone: data.contactPhone,
        description: data.description,
        status: data.status,
      },
    });
    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "site.updated",
      entityType: "Site",
      entityId: siteId,
    });
    revalidatePath("/app/sites");
    return { ok: true, message: "Site updated." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function deleteSiteAction(fields: { siteId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("sites:write");
    const scope = scoped(actor);
    await scope.site(fields.siteId);
    await prisma.site.update({ where: { id: fields.siteId }, data: { deletedAt: new Date() } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "site.deleted",
      entityType: "Site",
      entityId: fields.siteId,
    });
    revalidatePath("/app/sites");
    revalidatePath("/app");
  }, "Site removed.");
}

// Coerces blank lat/long to undefined so they are stored as NULL rather than 0.
function siteSource(formData: FormData): Record<string, unknown> {
  const raw = Object.fromEntries(formData.entries());
  return {
    ...raw,
    latitude: raw.latitude === "" ? undefined : raw.latitude,
    longitude: raw.longitude === "" ? undefined : raw.longitude,
  };
}

/* ------------------------------------------------------------------ Reports */

async function notifyCustomerPortalUsers(
  companyId: string,
  customerId: string,
  title: string,
  body: string,
) {
  const portalUsers = await prisma.customerUser.findMany({
    where: { companyId, customerId },
    select: { userId: true },
  });
  await Promise.all(
    portalUsers.map((portalUser) =>
      notify({ companyId, userId: portalUser.userId, type: "customer.share", title, body }),
    ),
  );
}

export async function createReportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("reports:write");
    const parsed = reportSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;
    const scope = scoped(actor);
    await requireModule(scope.companyId, "reports");
    await scope.customer(data.customerId);

    const report = await prisma.report.create({
      data: {
        companyId: scope.companyId,
        customerId: data.customerId,
        title: data.title,
        summary: data.summary,
        periodStart: data.periodStart ?? null,
        periodEnd: data.periodEnd ?? null,
        sharedWithCustomer: data.sharedWithCustomer,
      },
    });
    if (data.sharedWithCustomer) {
      await notifyCustomerPortalUsers(scope.companyId, data.customerId, "New report available", report.title);
    }
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "report.created",
      entityType: "Report",
      entityId: report.id,
      metadata: { sharedWithCustomer: data.sharedWithCustomer },
    });
    revalidatePath("/app/reports");
    revalidatePath("/app");
    return { ok: true, message: "Report created." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function toggleReportShareAction(fields: { id: string; shared: boolean }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("reports:write");
    const scope = scoped(actor);
    const parsed = shareRecordSchema.safeParse(fields);
    if (!parsed.success) throw new ValidationError("Invalid report.");
    await requireModule(scope.companyId, "reports");
    const report = await prisma.report.findFirst({
      where: { id: parsed.data.id, companyId: scope.companyId, deletedAt: null },
    });
    if (!report) throw new ForbiddenError("Report not found.");
    await prisma.report.update({
      where: { id: report.id },
      data: { sharedWithCustomer: parsed.data.shared },
    });
    if (parsed.data.shared) {
      await notifyCustomerPortalUsers(scope.companyId, report.customerId, "New report available", report.title);
    }
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: parsed.data.shared ? "report.shared" : "report.unshared",
      entityType: "Report",
      entityId: report.id,
    });
    revalidatePath("/app/reports");
  }, "Report visibility updated.");
}

export async function deleteReportAction(fields: { id: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("reports:write");
    const scope = scoped(actor);
    await requireModule(scope.companyId, "reports");
    const report = await prisma.report.findFirst({
      where: { id: fields.id, companyId: scope.companyId, deletedAt: null },
    });
    if (!report) throw new ForbiddenError("Report not found.");
    await prisma.report.update({ where: { id: report.id }, data: { deletedAt: new Date() } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "report.deleted",
      entityType: "Report",
      entityId: report.id,
    });
    revalidatePath("/app/reports");
  }, "Report removed.");
}

/* ------------------------------------------------------------------ Incidents */

export async function createIncidentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const actor = await requireCompanyPermission("incidents:write");
    const parsed = incidentSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const data = parsed.data;
    const scope = scoped(actor);
    await requireModule(scope.companyId, "incidents");
    await scope.customer(data.customerId);
    if (data.siteId) {
      const site = await scope.site(data.siteId);
      if (site.customerId !== data.customerId) throw new ValidationError("The site does not belong to that customer.");
    }

    const incident = await prisma.incident.create({
      data: {
        companyId: scope.companyId,
        customerId: data.customerId,
        siteId: data.siteId ?? null,
        title: data.title,
        description: data.description,
        severity: data.severity,
        status: data.status,
        occurredAt: data.occurredAt ?? new Date(),
        sharedWithCustomer: data.sharedWithCustomer,
      },
    });
    if (data.sharedWithCustomer) {
      await notifyCustomerPortalUsers(scope.companyId, data.customerId, "Incident shared with you", incident.title);
    }
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "incident.created",
      entityType: "Incident",
      entityId: incident.id,
      metadata: { severity: data.severity, sharedWithCustomer: data.sharedWithCustomer },
    });
    revalidatePath("/app/incidents");
    revalidatePath("/app");
    return { ok: true, message: "Incident recorded." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function toggleIncidentShareAction(fields: { id: string; shared: boolean }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("incidents:write");
    const scope = scoped(actor);
    const parsed = shareRecordSchema.safeParse(fields);
    if (!parsed.success) throw new ValidationError("Invalid incident.");
    await requireModule(scope.companyId, "incidents");
    const incident = await prisma.incident.findFirst({
      where: { id: parsed.data.id, companyId: scope.companyId, deletedAt: null },
    });
    if (!incident) throw new ForbiddenError("Incident not found.");
    await prisma.incident.update({
      where: { id: incident.id },
      data: { sharedWithCustomer: parsed.data.shared },
    });
    if (parsed.data.shared) {
      await notifyCustomerPortalUsers(scope.companyId, incident.customerId, "Incident shared with you", incident.title);
    }
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: parsed.data.shared ? "incident.shared" : "incident.unshared",
      entityType: "Incident",
      entityId: incident.id,
    });
    revalidatePath("/app/incidents");
  }, "Incident visibility updated.");
}

export async function updateIncidentStatusAction(fields: { id: string; status: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("incidents:write");
    const scope = scoped(actor);
    const status = z.enum(["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"]).safeParse(fields.status);
    if (!status.success) throw new ValidationError("Choose a valid incident status.");
    await requireModule(scope.companyId, "incidents");
    const incident = await prisma.incident.findFirst({
      where: { id: fields.id, companyId: scope.companyId, deletedAt: null },
    });
    if (!incident) throw new ForbiddenError("Incident not found.");
    await prisma.incident.update({ where: { id: incident.id }, data: { status: status.data } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "incident.status.changed",
      entityType: "Incident",
      entityId: incident.id,
      metadata: { status: status.data },
    });
    revalidatePath("/app/incidents");
  }, "Incident status updated.");
}

export async function deleteIncidentAction(fields: { id: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("incidents:write");
    const scope = scoped(actor);
    await requireModule(scope.companyId, "incidents");
    const incident = await prisma.incident.findFirst({
      where: { id: fields.id, companyId: scope.companyId, deletedAt: null },
    });
    if (!incident) throw new ForbiddenError("Incident not found.");
    await prisma.incident.update({ where: { id: incident.id }, data: { deletedAt: new Date() } });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "incident.deleted",
      entityType: "Incident",
      entityId: incident.id,
    });
    revalidatePath("/app/incidents");
  }, "Incident removed.");
}

/* ------------------------------------------------------------------ Notifications */

export async function markCompanyNotificationRead(fields: { notificationId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireTenant();
    const scope = scoped(actor);
    const notification = await scope.notification(fields.notificationId);
    if (!notification.readAt) {
      await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    }
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "notification.read",
      entityType: "Notification",
      entityId: notification.id,
    });
    revalidatePath("/app/notifications");
  }, "Marked as read.");
}

export async function markAllCompanyNotificationsRead(): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireCompanyPermission("notifications:read");
    const scope = scoped(actor);
    await prisma.notification.updateMany({
      where: { ...companyNotificationWhere(scope.companyId, actor.userId), readAt: null },
      data: { readAt: new Date() },
    });
    await recordAudit({
      userId: actor.userId,
      companyId: scope.companyId,
      action: "notification.read_all",
      entityType: "Notification",
    });
    revalidatePath("/app/notifications");
  }, "All notifications marked as read.");
}
