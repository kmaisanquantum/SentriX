import { NextResponse, type NextRequest } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { getActor } from "@/lib/tenant";
import { mimeFromPath, uploadDir } from "@/lib/upload";

// Authenticated file serving. Files are never public; only signed-in users can read them.
export async function GET(_request: NextRequest, { params }: { params: { path: string[] } }) {
  const actor = await getActor();
  if (!actor) return new NextResponse("Unauthorized", { status: 401 });

  const root = path.resolve(uploadDir());
  const abs = path.resolve(root, params.path.join("/"));
  if (!abs.startsWith(root + path.sep)) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const data = await fs.readFile(abs);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": mimeFromPath(abs),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
