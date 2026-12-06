import { redirect } from "next/navigation";
import { getActor } from "@/lib/tenant";

export default async function Home() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.isPlatformAdmin) redirect("/admin");
  if (actor.isCustomerPortal) redirect("/portal");
  redirect("/app");
}
