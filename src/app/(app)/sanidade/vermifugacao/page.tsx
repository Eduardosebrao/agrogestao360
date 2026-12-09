import type { Metadata } from "next";
import { HealthListPage } from "../health-pages";
export const metadata: Metadata = { title: "Vermifugação" };
export default function Page({ searchParams }: PageProps<"/sanidade/vermifugacao">) {
  return <HealthListPage kind="vermifugo" searchParams={searchParams} />;
}
