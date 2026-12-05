"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  Clock,
  Cpu,
  Database,
  FileText,
  Menu,
  MessageSquare,
  MonitorCheck,
  Phone,
  Play,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trophy,
  X,
  Zap,
  ZapOff,
  type LucideIcon,
} from "lucide-react";
import { PowerCutLogo } from "@/components/brand/Logo";
import { Reveal, Stagger, StaggerItem } from "@/components/landing/reveal";
import { DashboardCard, FaqArt, FeaturePhone, Skyline } from "@/components/landing/visuals";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "#top", id: "home", label: "Home" },
  { href: "#problem", id: "problem", label: "The Problem" },
  { href: "#how-it-works", id: "how-it-works", label: "How It Works" },
  { href: "#ussd", id: "ussd", label: "USSD & SMS" },
  { href: "#benefits", id: "benefits", label: "Benefits" },
  { href: "#faq", id: "faq", label: "FAQ" },
] as const;

const CHIPS: { icon: LucideIcon; label: string }[] = [
  { icon: Smartphone, label: "Dial & Invoice" },
  { icon: BarChart3, label: "Track Your Sales" },
  { icon: MessageSquare, label: "SMS Receipts" },
  { icon: RefreshCw, label: "Queue & Sync" },
];

const STRIP: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Smartphone,
    title: "Basic-Phone USSD",
    body: "Turn keypad entry into structured invoice requests, with ZMW totals calculated on the server.",
  },
  {
    icon: Zap,
    title: "Works Even During Load Shedding",
    body: "Submit invoices using any mobile phone when desktops, printers, and routers go dark.",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Reliable",
    body: "Idempotent sync, audit trails, and provisional references kept separate from official tax invoices.",
  },
];

const PROBLEMS: { icon: LucideIcon; title: string; body: string; blob: string }[] = [
  {
    icon: ZapOff,
    title: "Electricity Interruptions",
    body: "Desktop invoicing computers, printers, and broadband routers go dark during extended power outages.",
    blob: "radial-gradient(circle at 0% 100%, rgb(var(--pc-orange)) 0 42px, transparent 44px)",
  },
  {
    icon: Smartphone,
    title: "Device & Data Barriers",
    body: "Many cashiers and field traders operate with feature phones or low battery reserves without reliable 4G data.",
    blob: "radial-gradient(circle at 0% 100%, rgb(var(--pc-black)) 0 42px, transparent 44px)",
  },
  {
    icon: Clock,
    title: "Delayed Reconciliation",
    body: "Manual notebooks create discrepancies, lost buyer TPIN details, and missing audit trails when systems come back online.",
    blob: "radial-gradient(circle at 100% 100%, rgb(var(--pc-yellow)) 0 46px, transparent 48px)",
  },
];

const STEPS: { n: string; kicker: string; title: string; body: string; icon: LucideIcon }[] = [
  {
    n: "01",
    kicker: "Dial or Type",
    title: "Dial USSD",
    body: "Business owner dials the simulated USSD menu on any basic phone, verifies their registered business phone, and enters buyer TPIN and items.",
    icon: Phone,
  },
  {
    n: "02",
    kicker: "Persist & Reference",
    title: "Process",
    body: "Backend calculates ZMW totals using Decimal precision, stores the record in PostgreSQL, and issues a unique provisional reference (PCI-YYYY-NNNNNN).",
    icon: Cpu,
  },
  {
    n: "03",
    kicker: "Sync",
    title: "Instant SMS Receipts",
    body: "Simulated SMS confirmations are dispatched to both seller and buyer with amount, provisional reference, and PENDING_SYNC status.",
    icon: MessageSquare,
  },
  {
    n: "04",
    kicker: "Reconcile",
    title: "Resilient Sync Queue",
    body: "When the simulated ZRA endpoint is available, locked background workers process queued invoices with idempotency and audit trails.",
    icon: MonitorCheck,
  },
];

const MINI_STEPS: { n: string; title: string; body: string; icon: LucideIcon }[] = [
  {
    n: "01",
    title: "Dial USSD Channel",
    body: "Business owner enters buyer and transaction details on the simulated menu.",
    icon: Phone,
  },
  {
    n: "02",
    title: "Persist & Reference",
    body: "Backend calculates totals, saves the record, and generates a provisional reference.",
    icon: Database,
  },
  {
    n: "03",
    title: "Instant SMS Receipts",
    body: "Seller and buyer receive confirmation with the amount, reference, and PENDING_SYNC status.",
    icon: MessageSquare,
  },
  {
    n: "04",
    title: "Resilient Sync Queue",
    body: "Queued invoices are processed when the simulated ZRA endpoint becomes available.",
    icon: RefreshCw,
  },
];

const BUSINESS_BENEFITS = [
  "Never turn away corporate or TPIN-requiring buyers during power blackouts",
  "Eliminate lost paper receipts and manual end-of-day re-entry errors",
  "Provide immediate SMS proof-of-request to customers at the counter",
  "Track pending, synchronised, and rejected requests in one portal",
];

const ECOSYSTEM_BENEFITS = [
  "Captures structured transaction data from informal and semi-formal SMEs",
  "Preserves chronological audit logs and idempotency across outages",
  "Modular provider interfaces designed for future ZRA & telco approvals",
  "Strict separation between provisional tracking IDs and official tax invoices",
];

const FAQS: { q: string; a: string; icon: LucideIcon }[] = [
  {
    icon: FileText,
    q: "Are provisional references issued by PowerCut Invoice official ZRA tax invoice numbers?",
    a: "No. In this prototype, references formatted as PCI-YYYY-NNNNNN are internal provisional continuity references generated by PowerCut Invoice. Official ZRA tax invoice numbers, legal validity, and statutory fiscalisation require formal ZRA approval and live technical integration.",
  },
  {
    icon: Zap,
    q: "How does PowerCut Invoice work when ZESCO power or internet goes off?",
    a: "When computers, POS terminals, or Wi-Fi routers are unavailable, a shop owner or cashier can use any basic mobile phone to dial the USSD workflow, record buyer TPIN and line items, and immediately store the transaction in the PowerCut Invoice queue as PENDING_SYNC.",
  },
  {
    icon: Database,
    q: "Does the prototype connect to live Zamtel, MTN, Airtel, or ZRA servers?",
    a: "No. All USSD menus, SMS notifications, and ZRA synchronisation responses in this prototype run through modular local simulator interfaces so the entire resilience workflow can be demonstrated safely without live telecom credits or ZRA API credentials.",
  },
  {
    icon: ShieldCheck,
    q: "What happens if an invoice fails synchronisation or is rejected?",
    a: "Temporary connectivity failures are kept in PENDING_SYNC with exponential backoff retry scheduling and full attempt logs. Permanent rejections are flagged as REJECTED with the error code and explanation so the business owner and administrator can review and take corrective action.",
  },
];

const SELLER_SMS =
  "PowerCut Invoice: Your invoice request PCI-2026-000014 has been recorded. Amount: ZMW 8,004.00. Status: Pending synchronisation. This is a provisional reference, not an official ZRA tax invoice.";

const BUYER_SMS =
  "PowerCut Invoice: An invoice request has been recorded for your transaction. Reference: PCI-2026-000014. Amount: ZMW 8,004.00. Status: Pending synchronisation.";

function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-sun focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-canvas-black"
    >
      Skip to content
    </a>
  );
}

function SignInLink({ className }: { className?: string }) {
  return (
    <Link
      href="/login"
      className={cn(
        "inline-flex items-center justify-center rounded-full border border-canvas-white/25 px-4 py-2 text-sm font-semibold text-canvas-white motion-safe:transition-colors hover:border-sun hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun",
        className
      )}
    >
      Sign In
    </Link>
  );
}

function GetStartedLink({
  className,
  size = "md",
}: {
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <Link
      href="/register"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full bg-electric font-semibold text-canvas-black shadow-lift hover:bg-electric-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun focus-visible:ring-offset-2 focus-visible:ring-offset-canvas-black motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-0.5",
        size === "lg" ? "px-6 py-3 text-base" : "px-4 py-2 text-sm",
        className
      )}
    >
      Get Started
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

function ExploreDemoLink({ className }: { className?: string }) {
  return (
    <Link
      href="/login"
      className={cn(
        "inline-flex items-center justify-center gap-3 rounded-full border border-canvas-white/30 py-1.5 pl-1.5 pr-5 text-sm font-semibold text-canvas-white hover:border-sun hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-0.5",
        className
      )}
    >
      <span className="grid h-9 w-9 place-items-center rounded-full border border-current">
        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      </span>
      Explore the Demo
    </Link>
  );
}

function NavLinks({
  active,
  onNavigate,
  className,
  linkClassName,
}: {
  active: string;
  onNavigate?: () => void;
  className?: string;
  linkClassName?: string;
}) {
  return (
    <ul className={className}>
      {NAV.map((item) => {
        const isActive = active === item.id;
        return (
          <li key={item.id}>
            <a
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex rounded-full px-3 py-1.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun motion-safe:transition-colors",
                isActive
                  ? "bg-electric text-canvas-black"
                  : "text-ash hover:bg-canvas-white/10 hover:text-canvas-white",
                linkClassName
              )}
            >
              {item.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("home");

  useEffect(() => {
    const ids = NAV.filter((item) => item.id !== "home").map((item) => item.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => Boolean(node));
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        setActive(ids.find((id) => visible.has(id)) ?? "home");
      },
      { rootMargin: "-42% 0px -48% 0px", threshold: 0 }
    );
    elements.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-canvas-white/10 bg-canvas-black/90 text-canvas-white backdrop-blur-md">
      <div className="border-b border-canvas-white/10 px-4 py-2 text-center text-[11px] leading-relaxed text-ash sm:text-xs">
        <span className="inline-flex items-center justify-center gap-1.5">
          <Zap className="h-3.5 w-3.5 shrink-0 text-electric" aria-hidden="true" />
          Prototype Demonstration Platform — Simulated USSD, SMS &amp; ZRA Synchronisation. Not an official ZRA or telecom service.
        </span>
      </div>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="PowerCut Invoice home" onClick={() => setMenuOpen(false)}>
          <PowerCutLogo variant="light" showBadge={false} size="sm" />
        </Link>
        <nav aria-label="Primary" className="hidden lg:block">
          <NavLinks active={active} className="flex items-center gap-1" />
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <SignInLink />
          <GetStartedLink />
        </div>
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-canvas-white/20 text-canvas-white hover:border-electric hover:text-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun lg:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        </button>
      </div>
      {menuOpen ? (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-canvas-white/10 px-4 py-4 lg:hidden">
          <NavLinks
            active={active}
            onNavigate={() => setMenuOpen(false)}
            className="space-y-1"
            linkClassName="w-full px-3 py-2.5"
          />
          <div className="mt-4 flex flex-col gap-2">
            <SignInLink className="w-full" />
            <GetStartedLink className="w-full" />
          </div>
        </nav>
      ) : null}
    </header>
  );
}

function Eyebrow({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <span className="hidden h-px w-16 bg-current opacity-30 sm:block" aria-hidden="true" />
      <span className="inline-flex items-center gap-2 rounded-full bg-sun px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-canvas-black">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {children}
      </span>
      <span className="hidden h-px w-16 bg-current opacity-30 sm:block" aria-hidden="true" />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-canvas-black text-canvas-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-electric/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-10 top-24 hidden h-40 w-[28rem] rounded-full border-[14px] border-electric/80 lg:block"
        style={{ transform: "rotate(28deg)" }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-8 pt-12 sm:px-6 lg:grid-cols-2 lg:pb-10 lg:pt-16">
        <div>
          <p className="pc-rise inline-flex items-center gap-2 rounded-full border border-electric/40 bg-electric/15 px-3 py-1 text-xs font-semibold text-electric">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            Built for Zambian SME continuity during load-shedding
          </p>
          <h1 className="pc-rise mt-5 max-w-xl text-4xl font-black tracking-tight leading-[1.05] sm:text-5xl lg:text-6xl" style={{ animationDelay: "70ms" }}>
            Your business doesn&apos;t stop when the <span className="text-electric">power</span> goes off.
          </h1>
          <p className="pc-rise mt-5 max-w-xl text-base leading-relaxed text-ash sm:text-lg" style={{ animationDelay: "140ms" }}>
            Keep invoicing operations moving with an accessible mobile-based invoice submission
            experience designed for small businesses. Capture sales via basic USSD phones, issue
            provisional tracking references, notify buyers by SMS, and queue transactions until
            synchronisation resumes.
          </p>
          <ul className="pc-rise mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-canvas-white/10 bg-canvas-white/5 p-2" style={{ animationDelay: "200ms" }}>
            {CHIPS.map((chip) => (
              <li key={chip.label} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold">
                <chip.icon className="h-4 w-4 shrink-0 text-electric" aria-hidden="true" />
                {chip.label}
              </li>
            ))}
          </ul>
          <div className="pc-rise mt-6 flex flex-col gap-3 sm:flex-row sm:items-center" style={{ animationDelay: "260ms" }}>
            <GetStartedLink size="lg" />
            <ExploreDemoLink />
          </div>
          <p className="pc-rise mt-4 max-w-xl text-xs leading-relaxed text-ash" style={{ animationDelay: "320ms" }}>
            Prototype disclaimer: Generated PCI-YYYY-NNNNNN references are provisional continuity
            identifiers, not official ZRA tax invoice numbers.
          </p>
        </div>

        <div className="relative lg:min-h-[560px]">
          <div className="relative h-60 overflow-hidden rounded-[2rem] bg-canvas-black ring-1 ring-canvas-white/10 lg:absolute lg:inset-x-0 lg:top-0 lg:h-[320px]" aria-hidden="true">
            <div className="absolute -left-8 top-4 h-36 w-36 rounded-full bg-sun/30 blur-2xl" />
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice">
              <path d="M400 -20c80 70 140 50 250 150" stroke="rgb(var(--pc-orange))" strokeWidth="34" fill="none" strokeLinecap="round" />
              <path d="M450 10c80 70 120 40 210 140" stroke="rgb(var(--pc-yellow))" strokeWidth="12" fill="none" strokeLinecap="round" />
              <g>
                <rect x="36" y="36" width="280" height="12" rx="6" fill="rgb(var(--pc-orange))" />
                <rect x="48" y="60" width="48" height="62" rx="8" fill="rgb(var(--pc-yellow))" />
                <rect x="106" y="72" width="48" height="50" rx="8" fill="rgb(var(--pc-white))" />
                <rect x="164" y="56" width="48" height="66" rx="8" fill="rgb(var(--pc-orange))" />
                <rect x="222" y="76" width="48" height="46" rx="8" fill="rgb(var(--pc-yellow-soft))" />
                <rect x="36" y="140" width="280" height="12" rx="6" fill="rgb(var(--pc-white))" />
                <rect x="48" y="164" width="72" height="46" rx="8" fill="rgb(var(--pc-yellow))" />
                <rect x="130" y="164" width="72" height="46" rx="8" fill="rgb(var(--pc-orange))" />
                <rect x="212" y="164" width="72" height="46" rx="8" fill="rgb(var(--pc-white))" />
              </g>
            </svg>
            <p className="absolute left-5 top-5 rounded-full bg-electric px-3 py-1 text-xs font-bold text-canvas-black">
              Grid offline · invoicing still open
            </p>
          </div>
          <div className="pc-parallax relative z-10 -mt-16 px-1 lg:absolute lg:inset-x-3 lg:bottom-0 lg:mt-0 lg:px-0">
            <div className="pc-float will-change-transform">
              <DashboardCard />
            </div>
          </div>
        </div>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="rounded-[1.75rem] border border-canvas-white/10 bg-canvas-white/[0.03] p-6 sm:p-8">
          <div className="grid gap-8 md:grid-cols-3">
            {STRIP.map((item, index) => (
              <article
                key={item.title}
                className={cn("flex gap-4", index > 0 && "md:border-l md:border-canvas-white/10 md:pl-8")}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-electric/15 text-electric">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-canvas-white">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ash">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
          <Skyline className="mt-6 h-14 w-full text-electric md:ml-auto md:w-72" />
        </div>
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section id="problem" className="scroll-mt-32 bg-canvas-white py-20 text-canvas-black sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-3xl text-center text-mist">
          <Eyebrow icon={Zap}>The Business Continuity Problem</Eyebrow>
          <h2 className="mt-5 text-3xl font-black tracking-tight text-canvas-black sm:text-4xl lg:text-5xl">
            Power cuts and connectivity drops shouldn&apos;t halt{" "}
            <span className="text-electric-ink">legitimate commerce.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-mist sm:text-lg">
            Small traders, hardware suppliers, pharmacies, and groceries across Lusaka, Ndola, and
            Kitwe often rely on desktop POS systems or stable mobile broadband. When electricity or
            data drops, transactions pile up on paper or risk going unrecorded.
          </p>
        </Reveal>
        <Stagger className="mt-12 grid gap-5 md:grid-cols-3">
          {PROBLEMS.map((item) => (
            <StaggerItem key={item.title}>
              <article
                className="group relative h-full rounded-3xl border border-line bg-canvas-white p-6 shadow-card motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift"
                style={{ backgroundImage: item.blob }}
              >
                <span className="grid h-12 w-12 place-items-center rounded-full bg-sun-soft text-canvas-black motion-safe:transition-colors group-hover:bg-electric">
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mist">{item.body}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-32 bg-canvas-black py-20 text-canvas-white sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-3xl text-center text-ash">
          <Eyebrow icon={Zap}>How PowerCut Invoice Works</Eyebrow>
          <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
            Four-stage continuity architecture from <span className="text-electric">keypad</span> to{" "}
            <span className="text-electric">dashboard</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed sm:text-lg">
            Go from a basic-phone USSD session or the web portal to a business dashboard in four steps.
          </p>
        </Reveal>

        <Stagger className="mt-12 grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
          {STEPS.flatMap((step, index) => {
            const card = (
              <StaggerItem key={step.n} className="h-full">
                <article className="flex h-full flex-col rounded-3xl border border-line bg-canvas-white p-5 text-canvas-black shadow-card motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-electric text-xs font-black text-canvas-black">
                      {step.n}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-mist">{step.kicker}</span>
                  </div>
                  <span className="mx-auto mt-5 grid h-16 w-16 place-items-center rounded-2xl bg-electric-soft text-electric-ink">
                    <step.icon className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 text-center text-lg font-bold">{step.title}</h3>
                  <p className="mt-2 text-center text-sm leading-relaxed text-mist">{step.body}</p>
                </article>
              </StaggerItem>
            );
            if (index === STEPS.length - 1) return [card];
            return [
              card,
              <div key={`arrow-${step.n}`} className="flex justify-center lg:px-0.5" aria-hidden="true">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-electric text-canvas-black rotate-90 lg:rotate-0">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>,
            ];
          })}
        </Stagger>
      </div>
    </section>
  );
}

function CheckList({ items, on = "light" }: { items: string[]; on?: "light" | "dark" }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li
          key={item}
          className={cn(
            "flex items-start gap-2.5 text-sm leading-relaxed",
            on === "dark" ? "text-canvas-white" : "text-canvas-black"
          )}
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-electric text-canvas-black">
            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

function Ussd() {
  return (
    <section id="ussd" className="relative scroll-mt-32 overflow-hidden bg-canvas-white py-20 text-canvas-black sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-electric" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-6 -top-24 h-40 w-56 rounded-full bg-canvas-black" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr]">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full bg-electric px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-canvas-black">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            USSD Invoicing Simulator
          </span>
          <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">
            Interactive basic-phone workflow backed by a{" "}
            <span className="text-electric-ink">real state machine</span>
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-mist">
            Test the complete 15-screen USSD session right in your browser: multi-item entry, back
            navigation, invalid input recovery, session timeouts, status lookups, and
            backend-calculated ZMW totals.
          </p>
          <div className="mt-8">
            <FeaturePhone />
          </div>
          <div className="mt-8">
            <CheckList
              items={[
                "Works for ABC General Dealers, Lusaka Fresh Mart, Chanda Electronics, or newly registered shops",
                "Duplicate submission protection via idempotency keys",
                "Modular USSD gateway provider interface ready for carrier aggregators",
              ]}
            />
          </div>
          <Link
            href="/dashboard/ussd-simulator"
            className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-electric-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric"
          >
            Open the USSD simulator
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Reveal>

        <Stagger className="relative z-10 grid gap-4 sm:grid-cols-2 lg:pt-8">
          {MINI_STEPS.map((step) => (
            <StaggerItem key={step.n}>
              <article className="flex h-full flex-col rounded-3xl border border-line bg-canvas-white p-5 shadow-card motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift">
                <div className="flex items-center justify-between">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-electric text-xs font-black text-canvas-black">
                    {step.n}
                  </span>
                  <step.icon className="h-6 w-6 text-canvas-black" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mist">{step.body}</p>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>

      <div className="relative mx-auto mt-12 grid max-w-7xl gap-4 px-4 sm:px-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-line bg-sun-soft/60 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-canvas-black">Seller SMS (Simulated)</h3>
          <p className="mt-2 font-mono text-xs leading-relaxed text-mist">{SELLER_SMS}</p>
        </article>
        <article className="rounded-2xl border border-line bg-sun-soft/60 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-canvas-black">Buyer SMS (Simulated)</h3>
          <p className="mt-2 font-mono text-xs leading-relaxed text-mist">{BUYER_SMS}</p>
        </article>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section id="benefits" className="scroll-mt-32 bg-canvas-white pb-20 text-canvas-black sm:pb-24">
      <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <article className="h-full rounded-[1.75rem] bg-canvas-black p-6 text-canvas-white shadow-card sm:p-8 motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:shadow-lift">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-electric text-canvas-black">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="text-2xl font-black">
                Built for <span className="text-electric">Small Businesses</span>
              </h2>
            </div>
            <div className="mt-6">
              <CheckList items={BUSINESS_BENEFITS} on="dark" />
            </div>
          </article>
        </Reveal>
        <Reveal delay={0.08}>
          <article className="h-full rounded-[1.75rem] border border-line bg-canvas-white p-6 shadow-card sm:p-8 motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun text-canvas-black">
                <BarChart3 className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="text-2xl font-black">Benefits for the Digital Tax Ecosystem</h2>
            </div>
            <ul className="mt-6 space-y-3">
              {ECOSYSTEM_BENEFITS.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-mist">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sun text-canvas-black">
                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className="text-canvas-black">{item}</span>
                </li>
              ))}
            </ul>
          </article>
        </Reveal>
      </div>

      <div id="sync" className="mx-auto mt-5 grid max-w-7xl gap-5 px-4 sm:px-6 md:grid-cols-2">
        <article className="rounded-3xl border border-line bg-sun-soft p-6 motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-canvas-white text-electric-ink">
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-lg font-bold">Fault-Tolerant Synchronisation Queue</h3>
          <p className="mt-2 text-sm leading-relaxed text-mist">
            Administrators can toggle simulated ZRA availability, inject temporary network failures
            or validation rejections, and trigger manual or background-worker queue processing with
            PostgreSQL row-level locking (FOR UPDATE SKIP LOCKED).
          </p>
        </article>
        <article className="rounded-3xl border border-line bg-canvas-white p-6 shadow-card motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-1.5 hover:border-electric hover:shadow-lift">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-electric-soft text-electric-ink">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-lg font-bold">Business &amp; Administration Dashboards</h3>
          <p className="mt-2 text-sm leading-relaxed text-mist">
            Real-time analytics over stored ZMW transactions, searchable invoice registers, printable
            provisional invoice-request documents, buyer directories, SMS delivery logs, and immutable
            audit trails.
          </p>
        </article>
      </div>
    </section>
  );
}

function Faq() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section id="faq" className="relative scroll-mt-32 overflow-hidden bg-sun-soft py-20 sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-24 opacity-60"
        style={{
          backgroundImage: "radial-gradient(rgb(var(--pc-black) / 0.18) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-24 opacity-60"
        style={{
          backgroundImage: "radial-gradient(rgb(var(--pc-black) / 0.18) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow icon={MessageSquare}>FAQ</Eyebrow>
          <h2 className="mt-5 text-3xl font-black tracking-tight text-canvas-black sm:text-5xl">
            Frequently Asked <span className="text-electric-ink">Questions</span>
          </h2>
          <p className="mt-3 text-base text-mist">Find quick answers to common questions about PowerCut Invoice.</p>
          <span className="mx-auto mt-4 block h-1 w-16 rounded-full bg-electric" />
        </Reveal>

        <div className="mt-12 grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <Reveal>
            <FaqArt />
          </Reveal>
          <div className="space-y-3">
            {FAQS.map((item, index) => {
              const isOpen = openFaq === index;
              const panelId = `faq-panel-${index}`;
              const triggerId = `faq-trigger-${index}`;
              return (
                <article
                  key={item.q}
                  className={cn(
                    "rounded-2xl border bg-canvas-white shadow-card motion-safe:transition motion-safe:duration-300 motion-safe:hover:-translate-y-0.5 hover:border-electric hover:shadow-lift",
                    isOpen ? "border-electric bg-electric-soft" : "border-line"
                  )}
                >
                  <h3>
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="flex w-full items-center gap-3 px-4 py-4 text-left text-sm font-semibold text-canvas-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric sm:text-base"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-electric text-canvas-black">
                        <item.icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="flex-1">{item.q}</span>
                      <ChevronDown
                        className={cn("h-4 w-4 shrink-0 motion-safe:transition-transform", isOpen && "rotate-180")}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  <div id={panelId} role="region" aria-labelledby={triggerId} hidden={!isOpen}>
                    <p className="px-4 pb-4 pl-[3.75rem] text-sm leading-relaxed text-mist">{item.a}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-canvas-white/10 bg-canvas-black py-10 text-ash">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
        <div>
          <PowerCutLogo variant="light" showBadge={false} />
          <p className="mt-3 max-w-md text-xs leading-relaxed">
            PowerCut Invoice is a working business-continuity prototype for Zambian SMEs. All ZRA,
            USSD, and SMS integrations in this prototype are simulated locally and carry no official
            ZRA or telecom endorsement.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold">
          <Link href="/login" className="hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun">
            Sign In
          </Link>
          <Link href="/register" className="hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun">
            Register Business
          </Link>
          <Link href="/dashboard/ussd-simulator" className="hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun">
            USSD Simulator
          </Link>
          <Link href="/admin" className="hover:text-sun focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun">
            Admin Console
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div id="top" className="pc-landing min-h-screen bg-canvas-white text-canvas-black">
      <SkipLink />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">
        <Hero />
        <Problem />
        <HowItWorks />
        <Ussd />
        <Benefits />
        <Faq />
      </main>
      <SiteFooter />
    </div>
  );
}
