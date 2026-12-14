import {
  LayoutDashboard, Building2, Beef, Scale, Syringe, Warehouse, Settings, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/auth/permissions";

export interface NavItem {
  label: string;
  href?: string;
  icon?: LucideIcon;
  permission?: Permission;
  children?: NavItem[];
}

export const NAV: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
  {
    label: "Fazendas", icon: Building2, children: [
      { label: "Fazendas", href: "/fazendas" },
      { label: "Sócios e proprietários", href: "/socios" },
    ],
  },
  {
    label: "Pecuária", icon: Beef, permission: "animals.view", children: [
      { label: "Animais", href: "/pecuaria/animais" },
      { label: "Lotes", href: "/pecuaria/lotes" },
      { label: "Movimentações", href: "/pecuaria/movimentacoes" },
      { label: "Saídas e mortes", href: "/pecuaria/saidas" },
    ],
  },
  {
    label: "Pesagens", icon: Scale, permission: "animals.view", children: [
      { label: "Nova pesagem", href: "/pesagens/nova", permission: "weighings.write" },
      { label: "Pesagem em lote", href: "/pesagens/lote", permission: "weighings.write" },
      { label: "Histórico", href: "/pesagens/historico" },
      { label: "Indicadores", href: "/pesagens/indicadores" },
    ],
  },
  {
    label: "Sanidade", icon: Syringe, permission: "animals.view", children: [
      { label: "Vacinação", href: "/sanidade/vacinacao" },
      { label: "Vermifugação", href: "/sanidade/vermifugacao" },
      { label: "Produtos", href: "/sanidade/produtos" },
    ],
  },
  {
    label: "Confinamento", icon: Warehouse, permission: "animals.view", children: [
      { label: "Currais", href: "/confinamento/currais" },
      { label: "Lotes de confinamento", href: "/confinamento/lotes" },
      { label: "Dietas", href: "/confinamento/dietas" },
      { label: "Trato", href: "/confinamento/trato" },
      { label: "Indicadores", href: "/confinamento/indicadores" },
    ],
  },
  {
    label: "Administração", icon: Settings, children: [
      { label: "Usuários", href: "/administracao/usuarios", permission: "users.manage" },
      { label: "Perfis e permissões", href: "/administracao/perfis" },
      { label: "Configurações", href: "/administracao/configuracoes" },
    ],
  },
];
