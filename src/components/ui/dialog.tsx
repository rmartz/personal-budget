"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "@/lib/utils";

export const DialogRoot = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;
/** Opens a dialog from outside it, such as from a menu item. */
export const createDialogHandle = DialogPrimitive.createHandle;
export type DialogHandle<Payload = unknown> = DialogPrimitive.Handle<Payload>;

// Alias for use as <Dialog> in components that use the higher-level wrappers
const Dialog = DialogPrimitive.Root;

function DialogBackdrop({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      className={cn("fixed inset-0 bg-black/50 backdrop-blur-sm", className)}
      {...props}
    />
  );
}

// Every popup here and in alert-dialog.tsx is anchored to the top of the
// screen, not centred: a centred one re-centres as a note appears, moving the
// field being typed in (#1217). Its height cap keeps a 1rem margin below it,
// and a taller one scrolls.
function DialogPopup({ className, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Popup
      className={cn(
        "fixed left-1/2 top-[max(1rem,10dvh)] z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-border bg-popover text-popover-foreground p-6 shadow-lg max-h-[calc(100dvh-max(1rem,10dvh)-1rem)] overflow-y-auto",
        className,
      )}
      {...props}
    />
  );
}

// Higher-level wrapper used by EditLedgerDialog and CreateLedgerDialog:
// renders backdrop + popup in a portal, mirroring the ShadCN DialogContent pattern.
function DialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Popup>) {
  return (
    <DialogPortal>
      <DialogBackdrop />
      <DialogPrimitive.Popup
        className={cn(
          "fixed left-1/2 top-[max(1rem,10dvh)] z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-xl border border-border bg-popover text-popover-foreground p-6 shadow-lg max-h-[calc(100dvh-max(1rem,10dvh)-1rem)] overflow-y-auto",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("mb-4 flex flex-col gap-1", className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex justify-end gap-2", className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      className={cn("text-lg font-semibold", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      className={cn("mt-2 text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPopup,
  DialogTitle,
};
