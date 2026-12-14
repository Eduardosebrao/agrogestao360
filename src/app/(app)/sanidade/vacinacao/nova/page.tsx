import type { Metadata } from "next";
import { HealthNewPage } from "../../health-pages";
export const metadata: Metadata = { title: "Registrar vacinação" };
export default function Page({ searchParams }: PageProps<"/sanidade/vacinacao/nova">) {
  return <HealthNewPage kind="vacina" searchParams={searchParams} />;
}
