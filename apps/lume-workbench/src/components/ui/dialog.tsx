import * as DialogPrimitive from "@radix-ui/react-dialog";
import { LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("modal-header", className)} {...props} />;
}

export function DialogContent({ className, children, ...props }: DialogPrimitive.DialogContentProps) {
  const shouldReduceMotion = useReducedMotion();
  const duration = shouldReduceMotion ? 0 : 0.14;
  const offset = shouldReduceMotion ? 0 : 4;

  return (
    <DialogPrimitive.Portal forceMount>
      <LazyMotion features={domAnimation} strict>
        <DialogPrimitive.Overlay asChild forceMount>
          <m.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration }}
          />
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild forceMount aria-describedby={undefined} {...props}>
          <m.div
            className={cn("modal", className)}
            initial={{ opacity: 0, y: offset }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: offset }}
            transition={{ duration }}
          >
            {children}
          </m.div>
        </DialogPrimitive.Content>
      </LazyMotion>
    </DialogPrimitive.Portal>
  );
}
