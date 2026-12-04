import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  variant?: "dark" | "light";
  showBadge?: boolean;
  stacked?: boolean;
  className?: string;
}

export function PowerCutLogo({
  variant = "dark",
  showBadge = true,
  stacked = false,
  className,
}: LogoProps) {
  const isLight = variant === "light";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0B0B0D] border border-zinc-800 shadow-sm">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="3"
            y="2.5"
            width="13.5"
            height="19"
            rx="2.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />
          <path d="M6.5 7.5H13" stroke="#71717A" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6.5 11.5H10.5" stroke="#71717A" strokeWidth="1.6" strokeLinecap="round" />
          <path
            d="M17 7.5L12 14.5H16L14.2 21.5L21.5 13H17V7.5Z"
            fill="#FF7900"
            stroke="#0B0B0D"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {stacked ? (
        <div className="flex flex-col leading-none">
          <span className={cn("text-xl font-black tracking-tight", isLight ? "text-white" : "text-[#0B0B0D]")}>
            Power<span className="text-[#FF7900]">Cut</span>
          </span>
          <span
            className={cn(
              "text-[11px] font-bold tracking-[0.26em] uppercase mt-0.5",
              isLight ? "text-zinc-300" : "text-[#71717A]"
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
