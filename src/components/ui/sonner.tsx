import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-emerald-400" />
        ),
        info: (
          <InfoIcon className="size-4 text-blue-400" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-amber-400" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-rose-400" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
        ),
      }}
      style={
        {
          "--normal-bg": "hsl(0 0% 10%)",
          "--normal-text": "hsl(0 0% 95%)",
          "--normal-border": "hsl(0 0% 18%)",
          "--success-bg": "hsl(0 0% 10%)",
          "--success-text": "hsl(0 0% 95%)",
          "--success-border": "hsl(0 0% 18%)",
          "--error-bg": "hsl(0 0% 10%)",
          "--error-text": "hsl(0 0% 95%)",
          "--error-border": "hsl(0 0% 18%)",
          "--info-bg": "hsl(0 0% 10%)",
          "--info-text": "hsl(0 0% 95%)",
          "--info-border": "hsl(0 0% 18%)",
          "--warning-bg": "hsl(0 0% 10%)",
          "--warning-text": "hsl(0 0% 95%)",
          "--warning-border": "hsl(0 0% 18%)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast rounded-xl shadow-lg border border-neutral-800 text-sm font-medium",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
