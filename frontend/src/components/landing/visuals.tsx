"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  FileText,
  Send,
} from "lucide-react";

const CHART = [
  [8, 98],
  [48, 80],
  [90, 66],
  [132, 74],
  [174, 44],
  [216, 56],
  [258, 24],
  [300, 12],
] as const;

function formatCount(value: number) {
  return value.toLocaleString("en-US");
}

export function CountUp({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduce === null) return;
    if (reduce) {
      setDisplay(value);
      return;
    }

    const node = ref.current;
    if (!node) return;

    let frame = 0;
    let started = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started) return;
        started = true;
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / 1100);
          const eased = 1 - (1 - progress) ** 3;
          setDisplay(Math.round(value * eased));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        observer.disconnect();
      },
      { threshold: 0.45 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [reduce, value]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{formatCount(value)}</span>
      <span aria-hidden="true">{formatCount(display)}</span>
    </span>
  );
}

export function DashboardCard() {
  const reduce = useReducedMotion();
  const line = CHART.map(([x, y]) => `${x},${y}`).join(" ");
  const fill = `${line} 300,118 8,118`;

  return (
    <div
      role="region"
      aria-label="Sample business dashboard"
      className="rounded-[1.4rem] border border-canvas-white/10 bg-canvas-black/90 p-4 text-canvas-white shadow-card ring-1 ring-canvas-black/40 backdrop-blur-md sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-electric/15 text-electric">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          Business Dashboard
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sun/15 px-2 py-0.5 text-[11px] font-semibold text-sun">
          <span className="h-1.5 w-1.5 rounded-full bg-sun" aria-hidden="true" />
          Demo
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat icon={<FileText className="h-3.5 w-3.5" />} label="Total Invoices" value={124} />
        <Stat label="Total Value" value={98750} currency />
        <Stat icon={<Clock className="h-3.5 w-3.5" />} label="Pending" value={12} />
        <Stat icon={<CheckCircle2 className="h-3.5 w-3.5" />} label="Synced" value={112} />
      </div>

      <div className="mt-4 rounded-xl border border-canvas-white/10 bg-canvas-white/5 p-3">
        <div className="flex items-center justify-between text-[11px] font-semibold text-ash">
          <span>Invoice Activity</span>
          <span className="rounded-full bg-canvas-white/10 px-2 py-0.5 text-canvas-white">Last 30 days</span>
        </div>
        <motion.div
          className="mt-2 origin-bottom"
          initial={reduce ? false : { opacity: 0, scaleY: 0.72 }}
          whileInView={{ opacity: 1, scaleY: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <svg viewBox="0 0 308 124" className="h-28 w-full" role="img" aria-label="Sample invoice activity rising over 30 days">
            <defs>
              <linearGradient id="pc-activity-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgb(var(--pc-orange))" stopOpacity="0.45" />
                <stop offset="100%" stopColor="rgb(var(--pc-orange))" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[36, 68, 100].map((y) => (
              <line
                key={y}
                x1="0"
                x2="308"
                y1={y}
                y2={y}
                stroke="rgb(var(--pc-white))"
                strokeOpacity="0.08"
              />
            ))}
            <polygon points={fill} fill="url(#pc-activity-fill)" />
            <polyline
              points={line}
              fill="none"
              stroke="rgb(var(--pc-orange))"
              strokeWidth="3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {CHART.map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill="rgb(var(--pc-yellow))" stroke="rgb(var(--pc-orange))" strokeWidth="1.5" />
            ))}
          </svg>
        </motion.div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  currency = false,
  icon,
}: {
  label: string;
  value: number;
  currency?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-canvas-white/10 bg-canvas-white/5 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ash">
        {currency ? (
          <span className="rounded bg-electric px-1 py-0.5 text-[9px] font-black text-canvas-black">ZMW</span>
        ) : (
          <span className="text-electric">{icon}</span>
        )}
      </div>
      <div className="mt-1 text-lg font-black leading-none tabular-nums">
        <CountUp value={value} />
      </div>
      <div className="mt-1 text-[10px] text-ash">{label}</div>
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;

export function FeaturePhone() {
  return (
    <div className="relative mx-auto w-full max-w-[280px]">
      <div className="rounded-[2.2rem] border border-canvas-white/15 bg-canvas-black p-3 shadow-card">
        <div className="mb-2 flex items-center justify-between px-2 text-[10px] font-semibold text-ash">
          <span>USSD</span>
          <span>*384*724#</span>
        </div>
        <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-canvas-white/20" />
        <div className="rounded-2xl bg-sun-soft p-3 text-canvas-black">
          <p className="text-center text-[11px] font-black tracking-wide">POWERCUT INVOICE</p>
          <ol className="mt-2 space-y-1 text-[11px] font-semibold leading-tight">
            <li className="rounded-md bg-electric px-2 py-1">1. Create Invoice</li>
            <li className="px-2 py-0.5">2. Check Invoice Status</li>
            <li className="px-2 py-0.5">3. View Recent Invoices</li>
            <li className="px-2 py-0.5">4. Exit</li>
          </ol>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5 px-1 pb-1">
          {KEYS.map((key) => (
            <span
              key={key}
              className="grid h-8 place-items-center rounded-lg bg-canvas-white/10 text-xs font-semibold text-canvas-white"
            >
              {key}
            </span>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-5 w-[92%] rounded-2xl border border-line bg-canvas-white p-3 text-canvas-black shadow-card">
        <div className="flex items-start justify-between gap-2">
          <p className="text-[11px] font-bold leading-snug">
            Invoice PCI-2026-000014
            <span className="mt-1 block font-semibold text-mist">Saved. Amount: ZMW 8,004.00</span>
          </p>
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-electric text-canvas-black">
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-2 text-[10px] leading-snug text-electric-ink">
          Provisional reference, not an official ZRA tax invoice.
        </p>
      </div>
    </div>
  );
}

export function FaqArt() {
  return (
    <div className="relative mx-auto h-[320px] w-full max-w-md" aria-hidden="true">
      <div className="absolute left-4 top-8 h-64 w-64 rounded-full bg-sun-soft" />
      <div className="absolute left-8 top-16 w-52 -rotate-6 rounded-2xl bg-canvas-white p-4 shadow-card ring-1 ring-line">
        <Image src="/logo.png" alt="" width={48} height={48} className="h-12 w-12 object-contain" />
        <div className="mt-4 space-y-2">
          <div className="h-2 rounded-full bg-sun" />
          <div className="h-2 w-4/5 rounded-full bg-canvas-black/10" />
          <div className="h-2 w-3/5 rounded-full bg-canvas-black/10" />
        </div>
        <span className="absolute -bottom-3 -right-3 grid h-10 w-10 place-items-center rounded-full bg-electric text-canvas-black shadow-lift">
          <CheckCircle2 className="h-5 w-5" />
        </span>
      </div>
      <div className="absolute right-2 top-4 rounded-[1.6rem] bg-canvas-black px-5 py-4 text-3xl font-black tracking-tight text-canvas-white shadow-card">
        FAQ
        <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-sun" />
        <span className="absolute -left-3 bottom-2 h-3 w-3 rotate-12 rounded-sm bg-electric" />
      </div>
      <div className="absolute bottom-2 right-6 text-[7.5rem] font-black leading-none text-electric">?</div>
    </div>
  );
}

export function Skyline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 84" className={className} aria-hidden="true" fill="currentColor">
      <path
        opacity="0.9"
        d="M0 78h360v6H0zM8 78V58h18v20H8zm26 0V46h10V34h8v12h10v32H34zm40 0V40h16v-14h6v14h14v38H74zm48 0V50h22v28H122zm30 0V28h8V16h6v12h8v50h-22zm28 0V42h18v36h-18zm26 0V24h12V12h6v12h12v54H206zm36 0V48h20v30h-20zm28 0V36h8V22h6v14h10v42h-24zm32 0V52h22v26h-22z"
      />
      <path
        d="M8 70c48 14 110 16 180 6 52-8 100-6 164 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
