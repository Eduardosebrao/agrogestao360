import type { Metadata } from "next";
import { requireSession, can, hasTenantPermission, farmsWith } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ActiveBadge } from "@/components/app/status-badge";
import { FormDialog } from "@/components/app/form-dialog";
import { SettingsForm, EquipmentForm } from "./forms";

export const metadata: Metadata = { title: "Configurações" };

const CONN: Record<string, string> = { simulador: "Simulador", tcp_ip: "TCP/IP", bluetooth: "Bluetooth", serial: "Serial" };
const TYPE: Record<string, string> = { balanca: "Balança", leitor_rfid: "Leitor RFID", bastao_rfid: "Bastão RFID" };

export default async function SettingsPage() {
  const session = await requireSession();
  const supabase = await createClient();
  const [{ data: settings }, { data: equipment }, { data: categories }] = await Promise.all([
    supabase.from("tenant_settings").select("settings").maybeSingle(),
    supabase.from("equipment").select("*").in("farm_id", session.scopeFarmIds).is("deleted_at", null).order("name"),
    supabase.from("animal_categories").select("name, code, sex, tenant_id").is("deleted_at", null).order("sort_order"),
  ]);
  const eqFarms = farmsWith(session, "equipment.manage");
  const farmName = new Map(session.farms.map((f) => [f.id, f.name]));
  return (
    <>
      <PageHeader title="Configurações" description="Parâmetros da empresa, equipamentos e cadastros auxiliares." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Parâmetros da empresa</CardTitle><CardDescription>{hasTenantPermission(session, "settings.manage") ? "Valores usados nas validações e alertas." : "Somente o proprietário pode alterar."}</CardDescription></CardHeader>
          <CardContent><SettingsForm settings={(settings?.settings ?? {}) as Record<string, number>} readOnly={!hasTenantPermission(session, "settings.manage")} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Categorias de animais</CardTitle><CardDescription>Categorias padrão do sistema</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {(categories ?? []).map((c) => <Badge key={c.code} variant="secondary">{c.name}{c.sex ? ` (${c.sex === "M" ? "macho" : "fêmea"})` : ""}</Badge>)}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between">
          <div><CardTitle>Equipamentos</CardTitle><CardDescription>Balanças e leitores RFID. No MVP apenas simuladores estão operacionais.</CardDescription></div>
          {eqFarms.length > 0 && <FormDialog title="Novo equipamento" triggerLabel="Novo equipamento" wide><EquipmentForm farms={eqFarms} /></FormDialog>}
        </CardHeader>
        <Table>
          <THead><TR><TH>Nome</TH><TH>Tipo</TH><TH>Conexão</TH><TH>Fazenda</TH><TH>Fabricante / modelo</TH><TH>Status</TH><TH /></TR></THead>
          <TBody>
            {(equipment ?? []).map((e) => (
              <TR key={e.id}>
                <TD className="font-medium">{e.name}</TD><TD>{TYPE[e.equipment_type]}</TD>
                <TD>{e.is_simulator ? <Badge variant="simulation">Simulador</Badge> : <Badge variant="warning">{CONN[e.connection_type]} · não homologado</Badge>}</TD>
                <TD className="text-muted-foreground">{farmName.get(e.farm_id)}</TD><TD>{[e.manufacturer, e.model].filter(Boolean).join(" / ") || "—"}</TD>
                <TD><ActiveBadge active={e.active} /></TD>
                <TD className="text-right">{can(session, "equipment.manage", e.farm_id) && <FormDialog title="Editar equipamento" edit wide><EquipmentForm farms={eqFarms} equipment={e} /></FormDialog>}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
