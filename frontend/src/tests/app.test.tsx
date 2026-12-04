import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Providers } from "@/components/providers";
import LoginPage from "@/app/login/page";
import RegisterPage from "@/app/register/page";
import BusinessOverviewPage from "@/app/dashboard/page";
import CreateInvoicePage from "@/app/dashboard/create-invoice/page";
import UssdSimulatorPage from "@/app/dashboard/ussd-simulator/page";
import InvoiceDetailPage from "@/app/dashboard/invoices/[id]/page";
import AdminSyncQueuePage from "@/app/admin/sync-queue/page";

function mockFetch(routes: Record<string, unknown>) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method || "GET").toUpperCase();
    for (const [pattern, payload] of Object.entries(routes)) {
      if (url.includes(pattern)) {
        const result = typeof payload === "function" ? payload(url, method, init) : payload;
        return new Response(JSON.stringify(result), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }
    return new Response(JSON.stringify({ detail: `Unmocked route: ${method} ${url}` }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  });
}

function renderWithProviders(ui: React.ReactElement) {
  return render(<Providers>{ui}</Providers>);
}

describe("PowerCut Invoice Frontend Journeys", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Login page and allows signing in with demo account", async () => {
    const fetchSpy = mockFetch({
      "/auth/login": {
        access_token: "acc-123",
        refresh_token: "ref-123",
        user: {
          id: "u1",
          full_name: "Mwansa Phiri",
          email: "owner@powercut.demo",
          phone_number: "+260971000001",
          role: "BUSINESS_OWNER",
          is_active: true,
          onboarding_completed: true,
          created_at: new Date().toISOString(),
          business: null,
        },
      },
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderWithProviders(<LoginPage />);
    expect(screen.getByText(/Sign in to PowerCut Invoice/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Business Owner/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/auth/login"),
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("renders Registration page with prototype TPIN disclaimer and validation", async () => {
    vi.stubGlobal("fetch", mockFetch({}));
    renderWithProviders(<RegisterPage />);
    expect(screen.getByText(/Register Business Account/i)).toBeInTheDocument();
    expect(screen.getByText(/live ZRA taxpayer registries/i)).toBeInTheDocument();
  });

  it("loads Business Overview dashboard KPIs from API", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({
        "/reports/overview": {
          total_invoices: 15,
          total_invoice_value: "25400.00",
          pending_sync_count: 5,
          synced_simulated_count: 8,
          rejected_count: 2,
          ussd_invoices_count: 10,
          web_invoices_count: 5,
          daily_series: [{ date: "2026-12-01", invoice_count: 3, total_value: "4200.00" }],
          status_distribution: [{ status: "PENDING_SYNC", count: 5, total_value: "9000.00" }],
          channel_distribution: [{ channel: "USSD", count: 10, total_value: "18000.00" }],
        },
        "/invoices?page=1&page_size=6": { items: [] },
        "/system/status": {
          powercut_service: "ONLINE",
          zra_simulator_status: "UNAVAILABLE_SIMULATED",
          zra_simulator_available: false,
          simulation_mode: "NORMAL",
          ussd_simulator_status: "ACTIVE_SIMULATED",
          sms_simulator_status: "ACTIVE_SIMULATED",
          last_sync_at: null,
          disclaimer: "Prototype simulators active.",
        },
      })
    );

    renderWithProviders(<BusinessOverviewPage />);
    await waitFor(() => {
      expect(screen.getByText("15")).toBeInTheDocument();
      expect(screen.getByText(/ZMW 25,400\.00/i)).toBeInTheDocument();
    });
  });

  it("submits Create Invoice form to backend API", async () => {
    const fetchSpy = mockFetch({
      "/buyers": {
        items: [{ id: "b1", buyer_name: "Kabwe Hardware", tpin: "2001001101", phone_number: "+260966111222" }],
      },
      "/system/tax-rates": [
        { id: "t1", code: "DEMO_VAT_16", label: "Sample VAT", rate: "0.1600", is_default: true },
      ],
      "/invoices": { id: "inv-new", provisional_reference: "PCI-2026-000099" },
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderWithProviders(<CreateInvoicePage />);
    await waitFor(() => {
      expect(screen.getByText(/Kabwe Hardware/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Select Buyer/i), { target: { value: "b1" } });
    fireEvent.change(screen.getByPlaceholderText(/Cooking Oil 2L/i), {
      target: { value: "Solar Lamp" },
    });
    fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: /Submit Invoice Request/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/invoices"),
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("drives USSD simulator session start and user input", async () => {
    const fetchSpy = mockFetch({
      "/ussd/sessions/s1/input": {
        id: "s1",
        session_reference: "USSD-1",
        phone_number: "+260971000001",
        current_state: "BUSINESS_PHONE",
        status: "ACTIVE",
        screen_text: "Enter your registered business phone number:",
        expect_input: true,
        is_terminal: false,
        provisional_reference: null,
        created_invoice_id: null,
        expires_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      "/ussd/sessions": {
        id: "s1",
        session_reference: "USSD-1",
        phone_number: "+260971000001",
        current_state: "WELCOME",
        status: "ACTIVE",
        screen_text: "POWERCUT INVOICE\n1. Create Invoice",
        expect_input: true,
        is_terminal: false,
        provisional_reference: null,
        created_invoice_id: null,
        expires_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderWithProviders(<UssdSimulatorPage />);
    fireEvent.click(screen.getAllByRole("button", { name: /Dial \*384\*724#/i })[0]);

    await waitFor(() => {
      expect(screen.getAllByText(/1\. Create Invoice/i).length).toBeGreaterThan(0);
    });

    fireEvent.change(screen.getByPlaceholderText(/Type reply/i), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: /Send/i }));

    await waitFor(() => {
      expect(
        screen.getAllByText(/Enter your registered business phone number/i).length
      ).toBeGreaterThan(0);
    });
  });

  it("renders Invoice Details with provisional disclaimer banner", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({
        "/invoices/inv-1": {
          id: "inv-1",
          provisional_reference: "PCI-2026-000001",
          business_name: "ABC General Dealers",
          business_tpin: "1001001001",
          business_address: "Plot 142, Lusaka",
          business_phone: "+260971000001",
          business_verification_status: "DEMO_SAMPLE",
          buyer_name: "Kabwe Hardware",
          buyer_tpin: "2001001101",
          buyer_phone: "+260966111222",
          buyer_email: null,
          channel: "USSD",
          status: "PENDING_SYNC",
          payment_method: "CASH",
          notes: null,
          subtotal: "500.00",
          tax_amount: "80.00",
          total_amount: "580.00",
          currency: "ZMW",
          sync_attempts_count: 0,
          last_sync_at: null,
          zra_reference: null,
          rejection_code: null,
          rejection_reason: null,
          created_at: new Date().toISOString(),
          confirmed_at: new Date().toISOString(),
          items: [
            {
              id: "i1",
              description: "Cooking Oil 2L",
              quantity: "5",
              unit_price: "100.00",
              tax_rate: "0.1600",
              tax_amount: "80.00",
              line_total: "580.00",
            },
          ],
          sync_attempts: [],
          sms_notifications: [],
          audit_logs: [],
        },
      })
    );

    renderWithProviders(<InvoiceDetailPage />);
    await waitFor(() => {
      expect(
        screen.getByText(/PROVISIONAL INVOICE REQUEST — NOT AN OFFICIAL ZRA TAX INVOICE/i)
      ).toBeInTheDocument();
      expect(screen.getByText("Cooking Oil 2L")).toBeInTheDocument();
    });
  });

  it("renders Admin Synchronisation Controls and triggers Process All Pending", async () => {
    const fetchSpy = mockFetch({
      "/admin/sync/status": {
        zra_simulator_available: true,
        simulation_mode: "NORMAL",
        pending_count: 2,
        synced_count: 10,
        rejected_count: 1,
        failed_attempts_count: 1,
        last_sync_at: null,
        notice: "Demonstration ZRA simulator only.",
      },
      "/admin/sync/queue": {
        items: [
          {
            id: "inv-q1",
            provisional_reference: "PCI-2026-000010",
            business_name: "ABC General Dealers",
            buyer_name: "Kabwe Hardware",
            total_amount: "450.00",
            created_at: new Date().toISOString(),
            sync_attempts_count: 0,
            last_sync_at: null,
            status: "PENDING_SYNC",
            rejection_reason: null,
          },
        ],
        total: 1,
        total_pages: 1,
      },
      "/admin/sync/process": {
        processed_count: 1,
        accepted_count: 1,
        rejected_count: 0,
        temp_failure_count: 0,
        skipped_unavailable: false,
      },
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderWithProviders(<AdminSyncQueuePage />);
    await waitFor(() => {
      expect(screen.getByText("PCI-2026-000010")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Process All Pending/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("/admin/sync/process"),
        expect.objectContaining({ method: "POST" })
      );
    });
  });
});
