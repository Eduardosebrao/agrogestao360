"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ProductForm } from "./product-form";

export function ProductDialog({ product }: { product?: Parameters<typeof ProductForm>[0]["product"] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {product ? <Button variant="ghost" size="sm"><Pencil /> Editar</Button> : <Button><Plus /> Novo produto</Button>}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{product ? "Editar produto" : "Novo produto sanitário"}</DialogTitle></DialogHeader>
        <ProductForm product={product} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
