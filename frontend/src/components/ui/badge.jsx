import * as React from "react"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#1F5F99] focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#1F5F99] text-white shadow hover:bg-[#164A78]",
        secondary:
          "border-transparent bg-[#EEF3F8] text-[#334155] hover:bg-[#E3EBF4]",
        destructive:
          "border-transparent bg-[#B42318] text-white shadow hover:bg-[#921B13]",
        outline: "text-[#334155] border-[#DDE6EF]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  ...props
}) {
  return (<div className={cn(badgeVariants({ variant }), className)} {...props} />);
}

export { Badge, badgeVariants }
