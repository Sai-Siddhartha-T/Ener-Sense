import { it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import { query } from "./services/api";
it("limits consumer navigation", () => {
  render(
    <MemoryRouter>
      <Sidebar user={{ role: "Consumer" }} />
    </MemoryRouter>,
  );
  expect(screen.getByText("Household")).toBeVisible();
  expect(screen.queryByText("Maintenance")).toBeNull();
});
it("escapes filter values and omits empty fields", () =>
  expect(query({ city: "a&b", station: "" })).toBe("?city=a%26b"));

import { vi } from "vitest";
import App from "./App";
it("renders Google sign in and states when Google setup is missing", async () => {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
  window.__GOOGLE_CLIENT_ID__ = "";
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("signed out")));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("signed out")));
  render(<App />);
  expect(await screen.findByText("Continue with Google")).toBeVisible();
  expect(screen.queryByLabelText("Password")).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent("Google OAuth client ID");
  vi.unstubAllGlobals();
});
