import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { getPlatformSettings } from "@/lib/platform";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Register your company — SentriX" };

export default async function RegisterPage() {
  const settings = await getPlatformSettings();

  if (!settings.allowRegistrations) {
    return (
      <Card>
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Registrations are closed</h1>
          <p className="mt-1 text-sm text-slate-500">
            New company registrations are temporarily disabled. Please contact {settings.supportEmail} for assistance.
          </p>
          <p className="mt-6 text-sm text-slate-500">
            Already have an account?{" "}
            <Link href="/login" className="text-brand-600 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">Register your company</h1>
        <p className="mt-1 text-sm text-slate-500">
          Tell us about your organisation. Applications are reviewed by our platform team before activation.
        </p>
        <div className="mt-6">
          <RegisterForm />
        </div>
        <p className="mt-6 text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
