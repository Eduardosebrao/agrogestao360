import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("relative flex gap-3 rounded-lg border p-4 text-sm [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:mt-0.5", {
  variants: {
    variant: {
      default: "bg-card",
      info: "border-info/30 bg-info/5 text-[oklch(0.35_0.08_240)]",
      warning: "border-warning/40 bg-warning/10 text-warning-foreground",
      destructive: "border-destructive/30 bg-destructive/5 text-destructive",
      success: "border-success/30 bg-success/5 text-[oklch(0.35_0.1_150)]",
      simulation: "border-dashed border-[oklch(0.7_0.14_65)] bg-[oklch(0.98_0.04_85)] text-[oklch(0.42_0.11_60)]",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
