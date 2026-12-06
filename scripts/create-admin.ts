// One-time first Super Administrator. Reads FIRST_ADMIN_* from the environment; refuses weak passwords
// and refuses to run if a platform admin already exists. Remove FIRST_ADMIN_PASSWORD from env afterwards.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
async function main() {
  const email = process.env.FIRST_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.FIRST_ADMIN_NAME?.trim() || "Platform Administrator";
  const password = process.env.FIRST_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set FIRST_ADMIN_EMAIL and FIRST_ADMIN_PASSWORD.");
  if (password.length < 12) throw new Error("Password must be at least 12 characters.");
  if (await db.user.findFirst({ where: { isPlatformAdmin: true } })) throw new Error("A platform admin already exists. Aborting.");
  await db.user.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12), status: "ACTIVE", isPlatformAdmin: true } });
  console.log(`Super administrator created: ${email}. Now remove FIRST_ADMIN_PASSWORD from your environment.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => db.$disconnect());
