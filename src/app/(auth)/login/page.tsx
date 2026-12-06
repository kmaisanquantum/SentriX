import { redirect } from "next/navigation";
import Link from "next/link";
import { getActor } from "@/lib/tenant";
import { Card, CardContent } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in — SentriX" };

export default async function LoginPage({ searchParams }: { searchParams: { reset?: string; callbackUrl?: string } }) {
  const actor = await getActor();
  if (actor) {
    if (actor.isPlatformAdmin) redirect("/admin");
    if (actor.isCustomerPortal) redirect("/portal");
    redirect("/app");
  }
  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your credentials to continue.</p>
        {searchParams.reset ? (
          <p className="mt-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            Your password has been set. You can now sign in.
          </p>
        ) : null}
        <div className="mt-6">
          <LoginForm />
        </div>
        <div className="mt-6 flex items-center justify-between text-sm">
          <Link href="/forgot-password" className="text-brand-600 hover:underline">
            Forgot password?
          </Link>
          <Link href="/register" className="text-brand-600 hover:underline">
            Register your company
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
