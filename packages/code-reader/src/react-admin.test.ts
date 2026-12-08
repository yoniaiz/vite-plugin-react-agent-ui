import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createCodeReader } from "./index.ts";
import type { AppMap, Screen } from "./types.ts";

const FIXTURES = path.resolve(import.meta.dirname, "../fixtures");
const readers: { dispose(): void }[] = [];

afterAll(() => {
  for (const reader of readers) reader.dispose();
});

function readFixture(name: string): AppMap {
  const reader = createCodeReader({ root: path.join(FIXTURES, name) });
  readers.push(reader);

  return reader.map();
}

function screen(map: AppMap, id: string): Screen {
  const found = map.screens.find((s) => s.id === id);
  if (!found) throw new Error(`no screen ${id}; have ${map.screens.map((s) => s.id).join(", ")}`);

  return found;
}

describe("react-admin <Admin> and <Resource>", () => {
  const map = readFixture("react-admin");

  it("reads every resource view, custom route, the dashboard and the login page as screens", () => {
    expect(map.routers).toEqual(["react-admin"]);
    expect(map.unseen.routes).toEqual([]);
    expect(map.screens.map((s) => `${s.id} ${s.component?.name ?? ""}`)).toEqual([
      "/ Dashboard",
      "/#AppLayout AppLayout",
      "/customers CustomerList",
      "/customers/:id CustomerEdit",
      "/customers/:id/show CustomerShow",
      "/login Login",
      "/posters PosterList",
      "/posters/:id PosterEdit",
      "/posters/create PosterCreate",
      "/reviews ReviewList",
      "/reviews/:id/history ReviewHistory",
      "/segments Segments",
      "/welcome Welcome",
    ]);
  });

  it("puts resources, the dashboard and layout custom routes inside the app's layout, and noLayout routes and login outside it", () => {
    for (const id of ["/", "/customers", "/posters/create", "/reviews/:id/history", "/segments"]) expect(screen(map, id).parent).toBe("/#AppLayout");
    for (const id of ["/login", "/welcome"]) expect(screen(map, id).parent).toBeUndefined();
    expect(screen(map, "/").index).toBe(true);
    expect(screen(map, "/#AppLayout").layout).toBe(true);
  });

  it("reads what each screen shows, with params, through a spread of the resource's default export", () => {
    expect(screen(map, "/posters/:id").params).toEqual([{ name: "id" }]);
    expect(screen(map, "/posters/:id").controls.map((c) => `${c.kind}:${c.label}`)).toEqual(["textbox:Price"]);
    expect(screen(map, "/posters").controls.map((c) => `${c.kind}:${c.label}`)).toEqual(["button:Add poster"]);
    expect(screen(map, "/customers/:id/show").headings.map((h) => h.text)).toEqual(["Customer details"]);
    expect(screen(map, "/posters").reach.links.map((l) => l.from)).toEqual(["/#AppLayout"]);
  });

  it("knows the admin keeps its path in the URL's hash", () => {
    expect(map.hash).toBe(true);
  });

  it("an admin inside the app's own BrowserRouter uses plain paths", () => {
    const browser = readFixture("react-admin-browser");
    expect(browser.hash).toBeUndefined();
    expect(browser.screens.map((s) => s.id)).toEqual(["/books"]);
  });
});
