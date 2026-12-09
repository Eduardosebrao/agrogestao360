import type { Metadata } from "next";
import { HealthNewPage } from "../../health-pages";
export const metadata: Metadata = { title: "Registrar vermifugação" };
export default function Page() {
  return <HealthNewPage kind="vermifugo" />;
}
