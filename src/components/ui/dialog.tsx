"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { Capacitor } from "@capacitor/core"
import { App as CapApp } from "@capacitor/app"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ArrowLeft, XIcon } from "lucide-react"

// Global stack of active dialog close handlers for Android hardware Back button
const openDialogClosers: Array<() => void> = []
let backListenerRegistered = false

function ensureNativeBackListener() {
  if (backListenerRegistered || !Capacitor.isNativePlatform()) return
  backListenerRegistered = true
  CapApp.addListener("backButton", () => {
    const topCloser = openDialogClosers[openDialogClosers.length - 1]
    if (topCloser) {
      topCloser()
    }
  })
}

function Dialog({ open, onOpenChange, ...props }: DialogPrimitive.Root.Props) {
  const onOpenChangeRef = React.useRef(onOpenChange)
  onOpenChangeRef.current = onOpenChange

  React.useEffect(() => {
    if (!open) return

    ensureNativeBackListener()

    let closedByPopState = false
    const closer = () => {
      onOpenChangeRef.current?.(false, undefined as never)
    }

    openDialogClosers.push(closer)

    const stateMarker = { pennyDialog: true, ts: Date.now() }
    window.history.pushState(stateMarker, "")

    const handlePopState = () => {
      const top = openDialogClosers[openDialogClosers.length - 1]
      if (top === closer) {
        closedByPopState = true
        closer()
      }
    }

    window.addEventListener("popstate", handlePopState)

    return () => {
      window.removeEventListener("popstate", handlePopState)
      const idx = openDialogClosers.lastIndexOf(closer)
      if (idx !== -1) {
        openDialogClosers.splice(idx, 1)
      }
      if (!closedByPopState && window.history.state?.pennyDialog) {
        window.history.back()
      }
    }
  }, [open])

  return <DialogPrimitive.Root data-slot="dialog" open={open} onOpenChange={onOpenChange} {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-black/40 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
}) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          // Mobile: Full-screen with safe-area support
          "fixed inset-0 z-50 flex flex-col w-full h-dvh max-w-none max-h-none overflow-hidden rounded-none bg-card text-sm text-popover-foreground outline-none",
          "pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]",
          // Desktop/Tablet (sm+): Centered modal card
          "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[85vh] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:bg-popover sm:ring-1 sm:ring-foreground/10 sm:shadow-xl sm:pt-0 sm:pb-0",
          "duration-150 data-open:animate-in data-open:fade-in-0 sm:data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 sm:data-closed:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                variant="ghost"
                className="hidden sm:inline-flex absolute top-3 right-3 z-10 text-muted-foreground hover:text-foreground"
                size="icon-sm"
              />
            }
          >
            <XIcon className="size-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

function DialogHeader({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex items-center gap-3 px-4 py-3 sm:p-5 sm:pb-4 border-b border-border/60 shrink-0 bg-card/95 backdrop-blur-md",
        className
      )}
      {...props}
    >
      <DialogPrimitive.Close
        data-slot="dialog-back"
        aria-label="Back"
        className="sm:hidden flex items-center justify-center size-9 rounded-full bg-muted/70 hover:bg-muted text-foreground transition-all cursor-pointer shrink-0 active:scale-90"
      >
        <ArrowLeft className="size-4.5 stroke-[2.2]" />
      </DialogPrimitive.Close>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn("flex-1 overflow-y-auto px-5 py-6 sm:px-6 sm:py-7 space-y-5", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-row items-center justify-between gap-3 border-t border-border/60 bg-muted/40 px-4 py-3.5 sm:p-4 shrink-0",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          Close
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-lg leading-none font-semibold text-foreground",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-xs text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
