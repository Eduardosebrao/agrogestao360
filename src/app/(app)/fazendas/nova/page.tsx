import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { FarmForm } from "../farm-form";

export const metadata: Metadata = { title: "Nova fazenda" };

export default async function NewFarmPage() {
  const session = await requireSession();
  if (session.tenantRole !== "owner") redirect("/fazendas");
  return (
    <>
      <PageHeader title="Nova fazenda" breadcrumbs={[{ label: "Fazendas", href: "/fazendas" }, { label: "Nova" }]} />
      <Card><CardContent className="pt-5"><FarmForm /></CardContent></Card>
    </>
  );
}
