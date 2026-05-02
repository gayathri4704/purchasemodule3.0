import * as React from "react"
import { cn } from "@/lib/utils"

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-md border border-[#DDE6EF] bg-white px-3 py-2 text-sm font-medium text-[#13233A] shadow-sm shadow-slate-900/[0.03] transition-all placeholder:text-[#9AAABD] hover:border-[#BFD4EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5F99]/20 focus-visible:ring-offset-0 focus-visible:border-[#1F5F99] disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[#F4F7FA]",
        className
      )}
      ref={ref}
      {...props}
    />
  );
})
Input.displayName = "Input"

export { Input }
