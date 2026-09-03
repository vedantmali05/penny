"use client"

import * as React from "react"
import { Calendar as CalendarIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

function formatDate(date: Date | undefined) {
  if (!date) {
    return ""
  }

  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

function isValidDate(date: Date | undefined) {
  if (!date) {
    return false
  }
  return !isNaN(date.getTime())
}

export interface DatePickerProps {
  date?: Date
  onSelectDate?: (date?: Date) => void
  timestamp?: number
  onChange?: (timestamp: number) => void
  label?: string
  id?: string
  className?: string
  placeholder?: string
  disabled?: boolean
}

export function DatePicker({
  date: propDate,
  onSelectDate,
  timestamp,
  onChange,
  label = "Date",
  id = "date-picker",
  className,
  placeholder = "June 01, 2025",
  disabled,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const initialDate = React.useMemo(() => {
    if (timestamp) return new Date(timestamp)
    if (propDate) return propDate
    return new Date()
  }, [timestamp, propDate])

  const [date, setDate] = React.useState<Date | undefined>(initialDate)
  const [month, setMonth] = React.useState<Date | undefined>(initialDate)
  const [value, setValue] = React.useState<string>(formatDate(initialDate))

  React.useEffect(() => {
    const nextDate = timestamp ? new Date(timestamp) : propDate
    if (nextDate && isValidDate(nextDate)) {
      setDate(nextDate)
      setMonth(nextDate)
      setValue(formatDate(nextDate))
    }
  }, [timestamp, propDate])

  const handleDateSelect = (selectedDate: Date | undefined) => {
    setDate(selectedDate)
    if (selectedDate && isValidDate(selectedDate)) {
      setValue(formatDate(selectedDate))
      setMonth(selectedDate)
      onSelectDate?.(selectedDate)
      onChange?.(selectedDate.getTime())
    } else {
      onSelectDate?.(undefined)
    }
    setOpen(false)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    setValue(inputValue)
    const parsedDate = new Date(inputValue)
    if (isValidDate(parsedDate)) {
      setDate(parsedDate)
      setMonth(parsedDate)
      onSelectDate?.(parsedDate)
      onChange?.(parsedDate.getTime())
    }
  }

  return (
    <Field className={cn("w-full", className)}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <InputGroup className="h-11 rounded-xl">
        <InputGroupInput
          id={id}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault()
              setOpen(true)
            }
          }}
        />
        <InputGroupAddon align="inline-end">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <InputGroupButton
                  id={`${id}-trigger`}
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Select date"
                  disabled={disabled}
                >
                  <CalendarIcon />
                  <span className="sr-only">Select date</span>
                </InputGroupButton>
              }
            />
            <PopoverContent
              className="w-auto overflow-hidden p-0"
              align="end"
              alignOffset={-8}
              sideOffset={10}
            >
              <Calendar
                mode="single"
                selected={date}
                month={month}
                onMonthChange={setMonth}
                onSelect={handleDateSelect}
              />
            </PopoverContent>
          </Popover>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  )
}

export { DatePicker as DatePickerInput }

