import { formatNumber, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";

export function OccupancyBar({ occupied, capacity }: { occupied: number; capacity: number }) {
  const pct = capacity ? (occupied / capacity) * 100 : 0;
  const color = pct >= 100 ? "bg-destructive" : pct >= 85 ? "bg-warning" : "bg-primary";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs"><span>{formatNumber(occupied)} / {formatNumber(capacity)} cab.</span><span className="font-medium">{formatPct(pct, 0)}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, pct)}%` }} /></div>
    </div>
  );
}
