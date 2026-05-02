import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5F99] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#1F5F99] text-white shadow-sm shadow-slate-900/10 hover:bg-[#164A78] active:scale-[0.98] rounded-md",
        destructive:
          "bg-[#B42318] text-white shadow-sm hover:bg-[#921B13] active:scale-[0.98] rounded-md",
        outline:
          "border border-[#DDE6EF] bg-white text-[#334155] shadow-sm hover:bg-[#F4F8FC] hover:border-[#BFD4EA] active:scale-[0.98] rounded-md",
        secondary:
          "bg-[#EEF3F8] text-[#334155] shadow-sm hover:bg-[#E3EBF4] active:scale-[0.98] rounded-md",
        ghost:
          "text-[#52677D] hover:bg-[#EEF3F8] hover:text-[#13233A] rounded-md",
        link:
          "text-[#1F5F99] underline-offset-4 hover:underline rounded-none",
      },
      size: {
        default: "h-9 px-4 py-2 text-sm",
        sm: "h-8 px-3 text-xs rounded-md",
        lg: "h-10 px-6 text-sm",
        xl: "h-11 px-8 text-base",
        icon: "h-9 w-9 rounded-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Button = React.forwardRef(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  );
})
Button.displayName = "Button"

export { Button, buttonVariants }
