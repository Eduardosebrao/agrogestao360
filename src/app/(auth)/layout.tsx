import { LogoMark } from "@/components/layout/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-sidebar-primary/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-sidebar-accent/60" />
        <div className="relative flex items-center gap-3">
          <LogoMark className="size-11 text-sidebar-primary" />
          <div>
            <p className="text-xl font-bold">AgroGestão <span className="text-sidebar-primary">360</span></p>
            <p className="text-xs uppercase tracking-[0.18em] text-sidebar-muted">Gestão pecuária integrada</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Rebanho, pesagens, sanidade e confinamento em um só lugar.</h2>
          <p className="mt-4 text-sidebar-muted">Acompanhe indicadores reais de todas as suas fazendas, com segurança e controle de acesso por perfil.</p>
        </div>
        <p className="relative text-xs text-sidebar-muted">© {new Date().getFullYear()} AgroGestão 360</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <LogoMark className="text-primary" />
            <p className="text-lg font-bold">AgroGestão <span className="text-primary">360</span></p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
