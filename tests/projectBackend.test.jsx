// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const db = vi.hoisted(() => ({ rows: [], mine: [], calls: [], error: null }));
vi.mock("../src/MapView", () => ({ default: () => null }));
vi.mock("../src/lib/supabase", async (original) => {
  const ok = (data) => Promise.resolve({ data, error: null });
  return {
    ...(await original()),
    backendEnabled: true,
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: { user: { id: "u1" } } } }),
      },
      from: (table) => {
        const query = {
          select: () => query,
          order: () => query,
          in: () => query,
          eq: () => query,
          maybeSingle: () => ok(null),
          range: () => ok(table === "projects" ? db.rows : []),
          delete: () => ({
            eq: (column, id) => {
              db.calls.push(["delete", table, id]);
              return ok(null);
            },
          }),
        };
        return query;
      },
      rpc: (name, args) => {
        db.calls.push([name, args]);
        if (db.error) return Promise.resolve({ data: null, error: db.error });
        if (name === "my_project_ids") return ok(db.mine);
        if (name === "get_project_contact")
          return ok([{ phone: "9876543210", whatsapp: "9876543211" }]);
        return ok({ id: "v1", project_id: args.p_project, buyer_name: "B" });
      },
    },
  };
});
import {
  addProject,
  allProjects,
  reloadProjects,
  removeProject,
} from "../src/lib/projectStore";
import { requestVisitRemote } from "../src/lib/backend";
import {
  contactProject,
  forgetProjectContacts,
} from "../src/lib/projectContact";
import ProjectPage from "../src/components/ProjectPage";
import VisitRequests from "../src/pages/VisitRequests";
import { ownerVisits } from "../src/lib/ownerVisits";
import { projectListing } from "../src/data/projects";

const id = "prj-my-1767300000000-abc";
const row = {
  id,
  image: "villa",
  kind: "Gated community",
  name: "Lake View",
  builder: "Test Homes",
  city: "Coimbatore",
  locality: "Peelamedu",
  lat: 11.02,
  lng: 77,
  status: "New launch",
  units: "40 villas",
  land: "3 acres",
  options: [{ label: "2 BHK villa", area: 1500, areaMax: 1600, price: 9e6 }],
  approvals: ["RERA"],
  facts: [["Floors", "G + 1"]],
  amenities: ["Park"],
  about: "",
  photos: ["https://x.supabase.co/a.jpg"],
  posted_at: "2027-01-02T00:00:00Z",
};
const find = () => allProjects().find((p) => p.id === id);

beforeEach(() => {
  Object.assign(db, { rows: [row], mine: [], calls: [], error: null });
  forgetProjectContacts();
});
afterEach(cleanup);

it("shows other builders' projects and never offers to remove them", async () => {
  await reloadProjects();
  expect(find()).toMatchObject({ point: [11.02, 77], live: true, mine: false });
  render(<ProjectPage project={find()} onBack={vi.fn()} />);
  expect(screen.queryByRole("button", { name: "Remove project" })).toBeNull();
  expect(screen.queryByText("Sample project")).toBeNull();
});
it("posts numbers apart from the public project", async () => {
  db.rows = [];
  await reloadProjects();
  const { lat, lng, posted_at, ...rest } = row;
  await addProject({
    ...rest,
    point: [lat, lng],
    postedAt: posted_at,
    phone: "9876543210",
    whatsapp: "",
  });
  const [, args] = db.calls.find(([name]) => name === "post_project");
  expect(args.p_phone).toBe("9876543210");
  expect(args.p_project).not.toHaveProperty("phone");
  expect(find()).toMatchObject({ mine: true });
  expect(find()).not.toHaveProperty("phone");
  await removeProject(id);
  expect(db.calls).toContainEqual(["delete", "projects", id]);
  expect(find()).toBeUndefined();
});
it("keeps the project off the list when posting fails", async () => {
  db.rows = [];
  await reloadProjects();
  db.error = { message: "Check the sizes and prices." };
  await expect(addProject({ ...row, point: [11, 77] })).rejects.toThrow(
    "Check the sizes",
  );
  expect(find()).toBeUndefined();
});
it("asks the server for the builder's number once", async () => {
  await reloadProjects();
  const open = vi.spyOn(window, "open").mockReturnValue({});
  await contactProject(find(), "whatsapp");
  await contactProject(find(), "whatsapp");
  expect(open.mock.calls[0][0]).toContain("wa.me/919876543211");
  expect(
    db.calls.filter(([name]) => name === "get_project_contact"),
  ).toHaveLength(1);
});
it("sends project visits to the builder's visit requests", async () => {
  const visit = await requestVisitRemote(
    { id, isProject: true },
    { name: "Buyer", phone: "9123456789" },
    "2099-01-10",
  );
  expect(visit.propertyId).toBe(id);
  db.mine = [id];
  await reloadProjects();
  const mine = { ...visit, ownerId: "u1", date: "2099-01-10" };
  const received = ownerVisits([{ ...mine, status: "requested" }], {
    ownerId: "u1",
    isAgent: true,
  });
  render(
    <VisitRequests
      visits={received}
      listings={[projectListing(find())]}
      onBack={vi.fn()}
      onOpenListing={vi.fn()}
    />,
  );
  expect(screen.getByRole("heading", { name: "Lake View" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));
  await waitFor(() =>
    expect(db.calls).toContainEqual([
      "decide_visit",
      { p_visit: "v1", p_status: "accepted" },
    ]),
  );
});
