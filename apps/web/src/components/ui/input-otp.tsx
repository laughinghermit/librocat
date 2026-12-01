"use client"

import type * as React from "react"
import {
  OTPInput as OTPInputPrimitive,
  OTPInputGroup as OTPInputGroupPrimitive,
  OTPInputSeparator as OTPInputSeparatorPrimitive,
  OTPInputSlot as OTPInputSlotPrimitive,
} from "@ui-sdk/react/otp-input"
import { MinusIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/** A one-time code, a slot per character; `containerClassName` sizes the row. */
function InputOTP({
  className,
  containerClassName,
  ...props
}: React.ComponentProps<typeof OTPInputPrimitive> & {
  containerClassName?: string
}) {
  return (
    <OTPInputPrimitive
      className={cn(
        "flex items-center data-disabled:cursor-not-allowed data-disabled:opacity-50",
        containerClassName,
        className
      )}
      {...props}
    />
  )
}

function InputOTPGroup({
  className,
  ...props
}: React.ComponentProps<typeof OTPInputGroupPrimitive>) {
  return (
    <OTPInputGroupPrimitive
      className={cn(
        "flex items-center rounded-lg has-aria-invalid:border-destructive has-aria-invalid:ring-3 has-aria-invalid:ring-destructive/20",
        className
      )}
      {...props}
    />
  )
}

function InputOTPSlot({
  className,
  ...props
}: React.ComponentProps<typeof OTPInputSlotPrimitive>) {
  return (
    <OTPInputSlotPrimitive
      className={cn(
        "relative flex size-8 items-center justify-center border-y border-r border-input text-sm transition-all outline-none first:rounded-l-lg first:border-l aria-invalid:border-destructive data-active:z-10 data-active:border-ring data-active:ring-3 data-active:ring-ring/50 data-active:aria-invalid:border-destructive data-active:aria-invalid:ring-destructive/20 last:rounded-r-lg",
        "after:pointer-events-none after:absolute after:hidden after:h-4 after:w-px after:animate-caret-blink after:bg-foreground after:duration-1000 data-fake-caret:after:block motion-reduce:after:animate-none",
        className
      )}
      {...props}
    />
  )
}

function InputOTPSeparator({
  ...props
}: React.ComponentProps<typeof OTPInputSeparatorPrimitive>) {
  return (
    <OTPInputSeparatorPrimitive
      className="flex items-center [&_svg:not([class*='size-'])]:size-4"
      {...props}
    >
      <MinusIcon aria-hidden="true" />
    </OTPInputSeparatorPrimitive>
  )
}

export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }
