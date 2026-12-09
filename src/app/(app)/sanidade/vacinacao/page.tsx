import type { Metadata } from "next";
import { HealthListPage } from "../health-pages";
export const metadata: Metadata = { title: "Vacinação" };
export default function Page({ searchParams }: PageProps<"/sanidade/vacinacao">) {
  return <HealthListPage kind="vacina" searchParams={searchParams} />;
}
