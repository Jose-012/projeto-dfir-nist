import { AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { useDictionary } from "../i18n";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string | undefined;
}

export function Modal({ open, title, onClose, children, className }: ModalProps) {
  const t = useDictionary();
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) {
      restoreFocusTo.current = document.activeElement;
    }
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <AnimatePresence>
        {open && (
          <DialogContent
            className={className}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (restoreFocusTo.current?.isConnected) {
                restoreFocusTo.current.focus({ preventScroll: true });
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogClose asChild>
                <button className="icon-button" type="button" aria-label={t.common.close}>
                  <X size={18} aria-hidden="true" />
                </button>
              </DialogClose>
            </DialogHeader>
            <div className="modal-body">{children}</div>
          </DialogContent>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
