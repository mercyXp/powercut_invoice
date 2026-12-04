import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-10 w-full rounded-lg border border-surface-border bg-white px-3 py-2 text-sm text-[#0B0B0D] placeholder:text-[#71717A] focus:border-[#FF7900] focus:outline-none focus:ring-2 focus:ring-[#FF7900]/20 disabled:cursor-not-allowed disabled:bg-[#F4F4F5] disabled:opacity-60 dark:bg-[#0B0B0D] dark:border-zinc-700 dark:text-white dark:placeholder:text-zinc-500",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";
