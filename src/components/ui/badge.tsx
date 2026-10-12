import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex items-center justify-center gap-1.5 shrink-0 align-middle leading-none rounded-full border px-2.5 py-0.5 text-xs font-sans whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground font-semibold border-transparent",
        secondary: "bg-secondary text-secondary-foreground font-medium border-transparent",
        destructive: "bg-destructive text-destructive-foreground font-semibold border-transparent animate-pulse",
        emerald: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 font-medium",
        rose: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 font-medium",
        amber: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 font-medium",
        pink: "border-primary/35 bg-primary/10 text-primary hover:bg-primary/15 font-medium",
        outline: "border-border/60 bg-muted/50 text-muted-foreground hover:bg-muted font-medium",
        "record-only": "border-dashed border-muted-foreground/40 text-muted-foreground bg-transparent font-medium",
        ghost: "hover:bg-muted hover:text-muted-foreground border-transparent",
        link: "text-primary underline-offset-4 hover:underline border-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
