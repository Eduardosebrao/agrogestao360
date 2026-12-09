import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "border-transparent bg-primary/10 text-primary",
      secondary: "border-transparent bg-muted text-muted-foreground",
      success: "border-transparent bg-success/15 text-[oklch(0.4_0.12_150)]",
      warning: "border-transparent bg-warning/20 text-warning-foreground",
      destructive: "border-transparent bg-destructive/10 text-destructive",
      info: "border-transparent bg-info/10 text-[oklch(0.42_0.12_240)]",
      outline: "text-foreground",
      simulation: "border-dashed border-[oklch(0.65_0.15_60)] bg-[oklch(0.97_0.05_80)] text-[oklch(0.45_0.12_60)]",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
