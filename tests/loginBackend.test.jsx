// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resend: vi.fn(),
}));
const db = vi.hoisted(() => ({ role: "user" }));
vi.mock("../src/lib/supabase", async (original) => ({
  ...(await original()),
  backendEnabled: true,
  supabase: {
    auth,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { role: db.role }, error: null }),
        }),
      }),
    }),
    rpc: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
  },
}));
import LoginPage from "../src/components/LoginPage";

beforeEach(() => {
  vi.clearAllMocks();
  auth.resend.mockResolvedValue({ data: {}, error: null });
});
afterEach(cleanup);

const logIn = (tab) => {
  const onSignIn = vi.fn();
  render(<LoginPage onSignIn={onSignIn} />);
  fireEvent.click(screen.getByRole("tab", { name: tab }));
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "a@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "password123" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
  return onSignIn;
};

test.each([
  ["Agent", "user"],
  ["User", "agent"],
])("login on the %s tab uses the saved %s role", async (tab, role) => {
  db.role = role;
  auth.signInWithPassword.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  const onSignIn = logIn(tab);
  await waitFor(() =>
    expect(onSignIn).toHaveBeenCalledWith(expect.objectContaining({ role })),
  );
});

test("an unconfirmed account can ask for a new email", async () => {
  auth.signInWithPassword.mockResolvedValue({
    data: {},
    error: { message: "Email not confirmed" },
  });
  const onSignIn = logIn("User");
  fireEvent.click(await screen.findByRole("button", { name: "Resend email" }));
  await screen.findByText(/We sent a new link/);
  expect(auth.resend).toHaveBeenCalledWith(
    expect.objectContaining({ type: "signup", email: "a@example.com" }),
  );
  expect(onSignIn).not.toHaveBeenCalled();
});

test("a wrong password does not offer Resend email", async () => {
  auth.signInWithPassword.mockResolvedValue({
    data: {},
    error: { message: "Invalid login credentials" },
  });
  logIn("User");
  await screen.findByRole("alert");
  expect(screen.queryByRole("button", { name: "Resend email" })).toBeNull();
});
