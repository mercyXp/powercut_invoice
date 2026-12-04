import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  variant?: "dark" | "light";
  showBadge?: boolean;
  stacked?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PowerCutLogo({
  variant = "dark",
  showBadge = true,
  stacked = false,
  size = "md",
  className,
}: LogoProps) {
  const isLight = variant === "light";
  const imgSize =
    size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <img
        src="/logo.png"
        alt="PowerCut Invoice logo"
        className={cn("shrink-0 object-contain", imgSize)}
      />

      {stacked ? (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "text-xl font-black tracking-tight",
              isLight ? "text-white" : "text-[#0B0B0D] dark:text-white"
            )}
          >
            Power<span className="text-[#FF7900]">Cut</span>
          </span>
          <span
            className={cn(
              "text-[11px] font-bold tracking-[0.26em] uppercase mt-0.5",
              isLight ? "text-zinc-300" : "text-[#71717A] dark:text-zinc-400"
            )}
          >
            INVOICE
          </span>
        </div>
      ) : (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "font-extrabold tracking-tight text-base",
                isLight ? "text-white" : "text-[#0B0B0D] dark:text-white"
              )}
            >
              Power<span className="text-[#FF7900]">Cut</span>{" "}
              <span className="font-semibold tracking-wide text-sm uppercase">Invoice</span>
            </span>
            {showBadge && (
              <span className="rounded bg-[#FF7900]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FF7900] border border-[#FF7900]/30">
                Prototype
              </span>
            )}
          </div>
          <span
            className={cn(
              "text-[11px] font-medium mt-0.5",
              isLight ? "text-zinc-400" : "text-[#71717A] dark:text-zinc-400"
            )}
          >
            Business Continuity Layer
          </span>
        </div>
      )}
    </div>
  );
}
