import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Page from "@/app/page";

describe("PowerCut Invoice landing page", () => {
  it("keeps the public routes, section anchors, and ZRA disclaimer", () => {
    render(<Page />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /your business doesn't stop when the power goes off/i,
      })
    ).toBeInTheDocument();

    expect(screen.getAllByText(/not an official ZRA tax invoice/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/not official ZRA tax invoice numbers/i)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "The Problem" })).toHaveAttribute("href", "#problem");
    expect(screen.getByRole("link", { name: "How It Works" })).toHaveAttribute("href", "#how-it-works");
    expect(screen.getByRole("link", { name: "USSD & SMS" })).toHaveAttribute("href", "#ussd");
    expect(screen.getByRole("link", { name: "Benefits" })).toHaveAttribute("href", "#benefits");
    expect(screen.getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "#faq");

    const started = screen.getAllByRole("link", { name: /get started/i });
    expect(started.length).toBeGreaterThan(0);
    started.forEach((link) => expect(link).toHaveAttribute("href", "/register"));

    expect(screen.getAllByRole("link", { name: /^sign in$/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /explore the demo/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /open the ussd simulator/i })).toHaveAttribute(
      "href",
      "/dashboard/ussd-simulator"
    );

    const faq = screen.getByRole("button", {
      name: /are provisional references issued by PowerCut Invoice official ZRA tax invoice numbers/i,
    });
    expect(faq).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(faq);
    expect(faq).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByRole("button", { name: /open menu/i }));
    expect(screen.getByRole("navigation", { name: "Mobile" })).toBeInTheDocument();
  });
});
