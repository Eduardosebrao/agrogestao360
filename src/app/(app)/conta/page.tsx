import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const session = await requireSession();
  return (
    <>
      <PageHeader title="Minha conta" description={`${session.fullName} · ${session.email}`} />
      <Card className="max-w-xl">
        <CardHeader><CardTitle>Alterar senha</CardTitle></CardHeader>
        <CardContent><PasswordForm /></CardContent>
      </Card>
    </>
  );
}
