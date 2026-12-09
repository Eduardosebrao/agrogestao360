import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({
  label, value, icon: Icon, hint, tone = "default", unavailable,
}: {
  label: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  hint?: React.ReactNode;
  tone?: "default" | "green" | "amber" | "blue" | "muted";
  unavailable?: string;
}) {
  const tones = {
    default: "bg-primary/10 text-primary",
    green: "bg-success/15 text-[oklch(0.42_0.12_150)]",
    amber: "bg-warning/20 text-warning-foreground",
    blue: "bg-info/10 text-[oklch(0.45_0.12_240)]",
    muted: "bg-muted text-muted-foreground",
  };
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
          {unavailable ? (
            <>
              <p className="mt-1.5 text-lg font-semibold text-muted-foreground">Indisponível</p>
              <p className="mt-1 text-xs text-muted-foreground">{unavailable}</p>
            </>
          ) : (
            <>
              <p className="mt-1.5 text-2xl leading-tight font-semibold tracking-tight">{value}</p>
              {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
            </>
          )}
        </div>
        {Icon && (
          <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", tones[unavailable ? "muted" : tone])}>
            <Icon className="size-5" />
          </div>
        )}
      </div>
    </Card>
  );
}
