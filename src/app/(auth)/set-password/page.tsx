import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { verifyAuthToken } from "@/lib/tokens";
import { SetPasswordForm } from "./set-password-form";

export const metadata = { title: "Set your password — SentriX" };

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: { token?: string; type?: string };
}) {
  const token = searchParams.token ?? "";
  const type = searchParams.type === "RESET" ? "RESET" : "INVITE";
  const verified = await verifyAuthToken(token, type);

  if (!verified) {
    return (
      <Card>
        <CardContent className="p-6 sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">Link not valid</h1>
          <p className="mt-2 text-sm text-slate-500">
            This link is invalid, has expired, or has already been used. Please request a new link.
          </p>
          <Link href="/forgot-password" className="mt-4 inline-block text-brand-600 hover:underline">
            Request a new link
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">
          {type === "RESET" ? "Choose a new password" : "Welcome — set your password"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">Your password must be at least 12 characters.</p>
        <div className="mt-6">
          <SetPasswordForm token={token} type={type} />
        </div>
      </CardContent>
    </Card>
  );
}
