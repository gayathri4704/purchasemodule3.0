import * as React from "react"

import { cn } from "@/lib/utils"

const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-md border border-[#DDE6EF] bg-white px-3 py-2 text-sm font-medium text-[#13233A] shadow-sm shadow-slate-900/[0.03] placeholder:text-[#9AAABD] transition-all hover:border-[#BFD4EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5F99]/20 focus-visible:border-[#1F5F99] disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[#F4F7FA]",
        className
      )}
      ref={ref}
      {...props} />
  );
})
Textarea.displayName = "Textarea"

export { Textarea }
