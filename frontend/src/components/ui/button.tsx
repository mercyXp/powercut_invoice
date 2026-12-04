import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7900] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[#FF7900] text-white hover:bg-[#e56d00] shadow-sm",
        navy: "bg-[#0B0B0D] text-white hover:bg-[#1f1f24] shadow-sm",
        orange: "bg-[#FF7900] text-white hover:bg-[#e56d00] shadow-sm",
        info: "bg-[#2563EB] text-white hover:bg-blue-700 shadow-sm",
        destructive: "bg-[#DC2626] text-white hover:bg-red-700 shadow-sm",
        outline:
          "border border-surface-border bg-white text-[#0B0B0D] hover:bg-[#F4F4F5] dark:bg-[#141418] dark:border-zinc-700 dark:text-white dark:hover:bg-zinc-800",
        ghost: "text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#0B0B0D] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white",
        secondary: "bg-[#F4F4F5] text-[#0B0B0D] hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-lg px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
