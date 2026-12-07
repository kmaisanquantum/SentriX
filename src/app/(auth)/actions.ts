"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signOut } from "@/lib/auth";
import { recordAudit, requestIp } from "@/lib/audit";
import { notifyPlatformAdmins } from "@/lib/notifications";
import { saveUpload } from "@/lib/upload";
import { sendPasswordResetEmail, sendRegistrationReceivedEmail } from "@/lib/email";
import { consumeAuthToken, createResetToken } from "@/lib/tokens";
import { registerLimiter, forgotPasswordLimiter } from "@/lib/rate-limit";
import { getPlatformSettings } from "@/lib/platform";
import { errorMessage } from "@/lib/errors";
import { slugify } from "@/lib/utils";
import {
  forgotPasswordSchema,
  registrationSchema,
  setPasswordSchema,
} from "@/lib/validation";
import type { FormState } from "@/lib/action";

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

function ip(): string {
  return requestIp(headers()) ?? "unknown";
}

function zodState(error: z.ZodError): FormState {
  const flat = error.flatten();
  return { ok: false, message: "Please fix the highlighted fields.", errors: flat.fieldErrors as Record<string, string[]> };
}

async function uniqueSlug(base: string): Promise<string> {
  const root = slugify(base) || "company";
  let slug = root;
  let n = 1;
  while (await prisma.company.findUnique({ where: { slug } })) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

// Public company registration → PENDING company + first COMPANY_ADMIN (invited) + platform notification.
export async function registerCompany(_prev: FormState, formData: FormData): Promise<FormState> {
  const source = ip();
  if (!registerLimiter.check(source).allowed) {
    return { ok: false, message: "Too many registration attempts. Please try again later." };
  }

  const settings = await getPlatformSettings();
  if (!settings.allowRegistrations) {
    return { ok: false, message: "New company registrations are currently closed. Please contact platform support." };
  }

  const parsed = registrationSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return zodState(parsed.error);
  const data = parsed.data;

  const existing = await prisma.user.findFirst({ where: { email: data.adminEmail, deletedAt: null } });
  if (existing) {
    return { ok: false, errors: { adminEmail: ["An account with this email already exists."] }, message: "Please use a different email." };
  }

  let logoPath: string | undefined;
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    try {
      logoPath = (await saveUpload(logo)).relPath;
    } catch (error) {
      return { ok: false, errors: { logo: [errorMessage(error)] }, message: errorMessage(error) };
    }
  }

  const slug = await uniqueSlug(data.companyName);
  const passwordHash = await bcrypt.hash(data.password, 12);

  let companyId = "";
  try {
    await prisma.$transaction(async (tx) => {
      const company = await tx.company.create({
        data: {
          slug,
          name: data.companyName,
          registrationNumber: data.registrationNumber,
          country: data.country,
          province: data.province,
          city: data.city,
          address: data.address,
          contactPerson: data.contactPerson,
          email: data.companyEmail,
          phone: data.phone,
          website: data.website,
          description: data.description,
          logoPath,
          status: "PENDING",
        },
      });
      companyId = company.id;

      const adminRole = await tx.role.findUniqueOrThrow({ where: { key: "COMPANY_ADMIN" } });
      const user = await tx.user.create({
        data: {
          email: data.adminEmail,
          name: data.adminName,
          passwordHash,
          status: "INVITED",
        },
      });
      await tx.companyMembership.create({
        data: { userId: user.id, companyId: company.id, roleId: adminRole.id },
      });
    });
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }

  await recordAudit({
    companyId,
    action: "company.registered",
    entityType: "Company",
    entityId: companyId,
    ipAddress: source,
    metadata: { name: data.companyName, adminEmail: data.adminEmail },
  });
  await notifyPlatformAdmins(
    "company.pending",
    "New company registration",
    `${data.companyName} has registered and is awaiting approval.`,
  );
  await sendRegistrationReceivedEmail(data.adminEmail, data.adminName, data.companyName);

  return { ok: true, message: "Registration received. Your application is now pending review — we will email you once it is approved." };
}

export async function setPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = setPasswordSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return zodState(parsed.error);
  const { token, type, password } = parsed.data;

  const consumed = await consumeAuthToken(token, type);
  if (!consumed) {
    return { ok: false, message: "This link is invalid, expired, or has already been used. Request a new one." };
  }

  const user = await prisma.user.findUnique({
    where: { id: consumed.userId },
    select: { status: true, deletedAt: true },
  });
  if (!user || user.deletedAt || user.status === "SUSPENDED") {
    return { ok: false, message: "This account is not active. Contact your administrator." };
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.update({
    where: { id: consumed.userId },
    data: { passwordHash, status: "ACTIVE", failedLogins: 0, lockedUntil: null },
  });
  await recordAudit({
    userId: consumed.userId,
    action: type === "INVITE" ? "user.invite.accepted" : "user.password.reset",
    entityType: "User",
    entityId: consumed.userId,
  });

  redirect("/login?reset=1");
}

export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const source = ip();
  if (!forgotPasswordLimiter.check(source).allowed) {
    return { ok: false, message: "Too many requests. Please try again later." };
  }
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return zodState(parsed.error);

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (user && !user.deletedAt && user.status !== "SUSPENDED") {
    const token = await createResetToken(user.id);
    await sendPasswordResetEmail(user.email, user.name, token);
    await recordAudit({ userId: user.id, action: "user.password.reset_requested", entityType: "User", entityId: user.id });
  }
  // Always return the same message so we never reveal whether an email exists.
  return { ok: true, message: "If an account exists for that email, a reset link has been sent." };
}
