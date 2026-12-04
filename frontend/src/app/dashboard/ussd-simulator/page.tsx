"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import {
  BatteryCharging,
  Signal,
  RotateCcw,
  Send,
  XCircle,
  Smartphone,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import { useToast } from "@/components/providers";

interface UssdSessionState {
  id: string;
  session_reference: string;
  phone_number: string;
  current_state: string;
  status: string;
  screen_text: string;
  expect_input: boolean;
  is_terminal: boolean;
  provisional_reference: string | null;
  created_invoice_id: string | null;
  expires_at: string;
  updated_at: string;
}

interface HistoryLogItem {
  role: "system" | "user";
  text: string;
  timestamp: string;
}

export default function UssdSimulatorPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [callerPhone, setCallerPhone] = useState("+260971000001");
  const [session, setSession] = useState<UssdSessionState | null>(null);
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryLogItem[]>([]);

  const dialUssd = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<UssdSessionState>("/ussd/sessions", {
        method: "POST",
        body: JSON.stringify({ phone_number: callerPhone }),
      });
      setSession(res);
      setUserInput("");
      setHistory([
        {
          role: "system",
          text: res.screen_text,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      toast({
        title: "Failed to start USSD session",
        description: err instanceof ApiError ? err.detail : "Connection error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const sendInput = async (overrideInput?: string) => {
    if (!session || session.is_terminal) return;
    const val = (overrideInput ?? userInput).trim();
    if (!val) return;

    setLoading(true);
    try {
      const res = await apiFetch<UssdSessionState>(`/ussd/sessions/${session.id}/input`, {
        method: "POST",
        body: JSON.stringify({ input: val }),
      });
      setHistory((prev) => [
        ...prev,
        { role: "user", text: val, timestamp: new Date().toISOString() },
        { role: "system", text: res.screen_text, timestamp: new Date().toISOString() },
      ]);
      setSession(res);
      setUserInput("");

      if (res.current_state === "SUCCESS" && res.provisional_reference) {
        await queryClient.invalidateQueries({ queryKey: ["reports-overview"] });
        await queryClient.invalidateQueries({ queryKey: ["recent-invoices"] });
        toast({
          title: `USSD Invoice ${res.provisional_reference} Recorded`,
          description: "Stored as PENDING_SYNC and simulated SMS alerts created.",
          variant: "success",
        });
      }
    } catch (err) {
      toast({
        title: "USSD input error",
        description: err instanceof ApiError ? err.detail : "Session error",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const cancelSession = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const res = await apiFetch<UssdSessionState>(`/ussd/sessions/${session.id}/cancel`, {
        method: "POST",
      });
      setSession(res);
      setHistory((prev) => [
        ...prev,
        { role: "system", text: res.screen_text, timestamp: new Date().toISOString() },
      ]);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const keypadDigits = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy tracking-tight flex items-center gap-2">
            <Smartphone className="h-6 w-6 text-brand-orange" />
            USSD Simulator — Basic Phone Channel
          </h1>
          <p className="text-sm text-ink-muted">
            Interactive basic-phone simulation backed by a stateful FastAPI &amp; PostgreSQL USSD
            session engine.
          </p>
        </div>
        <Button variant="outline" onClick={dialUssd} disabled={loading}>
          <RotateCcw className="h-4 w-4" />
          {session ? "Reset & Redial *384*724#" : "Dial *384*724#"}
        </Button>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-brand-orange shrink-0" />
        <span>
          <strong>USSD Simulation Notice:</strong> This is a simulated telecom USSD session running
          against your PowerCut Invoice backend—not a live Zamtel/MTN/Airtel USSD gateway.
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Realistic Basic Phone Frame */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-full max-w-[340px] rounded-[34px] bg-slate-900 p-4 shadow-2xl border-4 border-slate-700 text-white">
            {/* Phone Speaker */}
            <div className="mx-auto w-16 h-1.5 rounded-full bg-slate-700 mb-3" />

            {/* Phone Display Screen */}
            <div className="rounded-xl bg-[#E8EFE8] text-[#142018] border-2 border-slate-600 p-3.5 shadow-inner min-h-[300px] flex flex-col justify-between font-mono">
              <div>
                {/* Status Bar */}
                <div className="flex items-center justify-between text-[10px] font-semibold border-b border-slate-400/60 pb-1.5 mb-2.5 text-slate-700">
                  <span className="flex items-center gap-1">
                    <Signal className="h-3 w-3" />
                    2G ZAM-SIM
                  </span>
                  <span>
                    {session ? `USSD: ${session.status}` : "IDLE"}
                  </span>
                  <span className="flex items-center gap-1">
                    82%
                    <BatteryCharging className="h-3.5 w-3.5" />
                  </span>
                </div>

                {/* Screen Content */}
                {!session ? (
                  <div className="py-10 text-center space-y-3">
                    <div className="text-xs font-bold uppercase tracking-wider">
                      PowerCut Invoice USSD
                    </div>
                    <div className="text-lg font-bold tracking-widest">*384*724#</div>
                    <p className="text-[11px] text-slate-600">
                      Press &quot;Dial USSD&quot; below to open a simulated basic-phone session.
                    </p>
                  </div>
                ) : (
                  <pre className="whitespace-pre-wrap text-xs leading-relaxed font-mono break-words">
                    {session.screen_text}
                  </pre>
                )}
              </div>

              {/* Input Prompt Area inside LCD */}
              {session && session.expect_input && !session.is_terminal && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendInput();
                  }}
                  className="mt-3 pt-2 border-t border-slate-400/60 space-y-2"
                >
                  <input
                    type="text"
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    placeholder="Type reply (e.g. 1)..."
                    className="w-full rounded border border-slate-500 bg-white px-2.5 py-1.5 text-xs font-mono text-ink focus:outline-none focus:ring-1 focus:ring-brand-blue"
                    autoFocus
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={cancelSession}
                      disabled={loading}
                      className="rounded bg-slate-300 hover:bg-slate-400 text-slate-900 py-1.5 text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading || !userInput.trim()}
                      className="rounded bg-navy hover:bg-navy-dark text-white py-1.5 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </div>
                </form>
              )}

              {session && session.is_terminal && (
                <div className="mt-3 pt-2 border-t border-slate-400/60 flex flex-col gap-2">
                  {session.created_invoice_id && (
                    <Link
                      href={`/dashboard/invoices/${session.created_invoice_id}`}
                      className="rounded bg-status-success text-white py-1.5 px-2 text-center text-xs font-semibold hover:bg-green-700 inline-flex items-center justify-center gap-1"
                    >
                      View Recorded Invoice <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={dialUssd}
                    className="rounded bg-navy text-white py-1.5 text-xs font-semibold hover:bg-navy-dark"
                  >
                    Start New USSD Session
                  </button>
                </div>
              )}
            </div>

            {/* Dialer & Keypad */}
            <div className="mt-4 space-y-3">
              {!session && (
                <div className="space-y-2">
                  <label className="block text-[11px] text-slate-300">
                    Handset Caller Number
                  </label>
                  <Input
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                    className="bg-slate-800 border-slate-600 text-white text-xs h-8"
                  />
                  <Button
                    type="button"
                    variant="orange"
                    className="w-full"
                    onClick={dialUssd}
                    disabled={loading}
                  >
                    Dial *384*724#
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-1">
                {keypadDigits.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={!session || session.is_terminal || loading}
                    onClick={() => setUserInput((prev) => prev + digit)}
                    className="h-9 rounded-lg bg-slate-800 hover:bg-slate-700 active:bg-slate-600 border border-slate-700 text-sm font-semibold text-slate-100 disabled:opacity-40"
                  >
                    {digit}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Guide + Session History */}
        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Seeded Demo Walkthrough Inputs</CardTitle>
              <CardDescription>
                Use these sample records to walk through a complete outage-mode USSD invoice
              </CardDescription>
            </CardHeader>
            <CardContent className="text-xs space-y-2.5 text-ink-muted">
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-surface-border bg-surface-bg p-3">
                  <div className="font-semibold text-navy">Registered Business Phones</div>
                  <ul className="mt-1 space-y-1 font-mono text-[11px]">
                    <li>• 0971000001 — ABC General Dealers</li>
                    <li>• 0972000002 — Lusaka Fresh Mart</li>
                    <li>• 0973000003 — Chanda Electronics</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-bg p-3">
                  <div className="font-semibold text-navy">Sample Buyer TPINs (Demo Only)</div>
                  <ul className="mt-1 space-y-1 font-mono text-[11px]">
                    <li>• 2001001101 — Kabwe Hardware (Saved)</li>
                    <li>• 2001001102 — Zambezi Catering (Saved)</li>
                    <li>• 2001009999 — Triggers Demo Rejection</li>
                    <li>• Any 6-20 chars — Manual Buyer Entry</li>
                  </ul>
                </div>
              </div>
              {session && (
                <div className="rounded-lg border border-surface-border p-3 flex flex-wrap gap-4 text-[11px]">
                  <span>
                    <strong>Session Ref:</strong> {session.session_reference}
                  </span>
                  <span>
                    <strong>State:</strong> {session.current_state}
                  </span>
                  <span>
                    <strong>Expires:</strong> {formatDateTime(session.expires_at)}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Session Transcript History</CardTitle>
              <CardDescription>
                Every prompt and user response exchanged with the backend USSD state machine
              </CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-xs text-ink-muted py-6 text-center">
                  Start a USSD session on the handset to view the live session log.
                </p>
              ) : (
                <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {history.map((item, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg p-3 text-xs ${
                        item.role === "user"
                          ? "bg-blue-50 border border-blue-200 ml-8"
                          : "bg-surface-bg border border-surface-border mr-8"
                      }`}
                    >
                      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-ink-muted mb-1">
                        <span>{item.role === "user" ? "Handset Input" : "USSD Gateway"}</span>
                        <span>{formatDateTime(item.timestamp)}</span>
                      </div>
                      <pre className="whitespace-pre-wrap font-mono text-ink">{item.text}</pre>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
