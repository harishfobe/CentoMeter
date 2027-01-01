import { expect, it } from "vitest";
import { mixProjects } from "../src/lib/mixProjects";

const items = [10, 20, 30, 40].map((price) => ({ id: price, price, area: 1 }));
const project = (id, price) => ({ id, options: [{ price, area: 1 }] });
const order = (rows) => rows.map((r) => (r.item || r.project).id);

it("places a project after every second property", () => {
  expect(order(mixProjects(items, [project("a", 1), project("b", 2)]))).toEqual(
    [10, 20, "a", 30, 40, "b"],
  );
});
it("keeps a price sort in order", () => {
  expect(order(mixProjects(items, [project("a", 25)], "low"))).toEqual([
    10,
    20,
    "a",
    30,
    40,
  ]);
  const high = [...items].reverse();
  expect(order(mixProjects(high, [project("a", 25)], "high"))).toEqual([
    40,
    30,
    "a",
    20,
    10,
  ]);
});
