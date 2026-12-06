import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Health check: returns 200 as long as the Next.js process is up. The database
// status is included in the body but does NOT change the HTTP status — otherwise
// an unreachable DB would make Coolify mark the container unhealthy and return
// 503 to users, hiding the real error from the runtime logs.
export async function GET() {
  let db = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    db = true;
  } catch {
    db = false;
  }
  return NextResponse.json({ status: db ? "ok" : "degraded", db });
}
