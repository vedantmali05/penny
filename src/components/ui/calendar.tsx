"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"

import { cn } from "@/lib/utils"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3 bg-popover rounded-xl border border-border/60 text-popover-foreground shadow-md w-[280px]", className)}
      classNames={{
        months: "flex flex-col space-y-4",
        month: "space-y-3",
        caption: "flex items-center justify-between w-full h-8 px-1 relative mb-2",
        caption_label: "text-xs font-semibold text-foreground mx-auto",
        nav: "flex items-center gap-1",
        nav_button: "size-7 bg-card hover:bg-muted border border-border/60 p-0 flex items-center justify-center rounded-lg text-foreground transition-colors cursor-pointer",
        nav_button_previous: "absolute left-0 top-0 z-10",
        nav_button_next: "absolute right-0 top-0 z-10",
        table: "w-full border-collapse space-y-1",
        head_row: "flex w-full items-center mb-1",
        head_cell: "text-muted-foreground font-medium text-[0.75rem] flex items-center justify-center flex-1 h-8",
        row: "flex w-full items-center mt-1",
        cell: "h-8 p-0 text-center text-xs flex items-center justify-center flex-1 relative",
        day: cn(
          "size-8 p-0 font-medium text-xs flex items-center justify-center rounded-lg transition-colors hover:bg-muted text-foreground cursor-pointer"
        ),
        day_range_start: "day-range-start",
        day_range_end: "day-range-end",
        day_selected:
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground font-semibold shadow-xs",
        day_today: "border border-primary/50 font-bold text-primary",
        day_outside:
          "day-outside text-muted-foreground/30 opacity-40 hover:bg-transparent",
        day_disabled: "text-muted-foreground/30 opacity-30 cursor-not-allowed",
        day_range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        day_hidden: "invisible",
        ...classNames,
      }}
      components={{
        IconLeft: ({ className, ...props }) => (
          <ChevronLeft className={cn("size-3.5", className)} {...props} />
        ),
        IconRight: ({ className, ...props }) => (
          <ChevronRight className={cn("size-3.5", className)} {...props} />
        ),
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
