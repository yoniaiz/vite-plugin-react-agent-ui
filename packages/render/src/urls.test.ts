import { createElement, Fragment, isValidElement, type FunctionComponent, type ReactElement } from "react";
import { describe, expect, test } from "vitest";
import { createViewGuard } from "./urls.ts";

const ORIGIN = "http://app.test";
const wrappers = new WeakSet<object>();

function wrapper(name: string): FunctionComponent<Record<string, unknown>> {
  const Wrapped = (props: object) => createElement("span", props);
  Object.defineProperty(Wrapped, "name", { value: name });
  wrappers.add(Wrapped);
  return Wrapped;
}

function guard(network = false) {
  const reported: string[] = [];
  const view = createViewGuard({ network: () => network, isWrapper: (type) => typeof type === "function" && wrappers.has(type), report: (message) => reported.push(message), origin: ORIGIN });
  return { view, reported };
}

const props = (node: unknown) => (node as ReactElement<Record<string, unknown>>).props;

describe("the view guard", () => {
  test("keeps own-origin, relative, data: and blob: URLs and drops the rest with a reason", () => {
    const { view, reported } = guard();
    const out = view.node([
      createElement("img", { key: "a", src: "/logo.png" }),
      createElement("img", { key: "b", src: `${ORIGIN}/x.png` }),
      createElement("img", { key: "c", src: "data:image/gif;base64,AAAA" }),
      createElement("img", { key: "d", src: `blob:${ORIGIN}/1234` }),
      createElement("img", { key: "e", src: "https://cdn.other.test/x.png" }),
      createElement("a", { key: "f", href: "javascript:alert(1)" }),
      createElement("img", { key: "g", srcSet: "/a.png 1x, https://cdn.other.test/b.png 2x" }),
    ]) as ReactElement[];
    expect(out.map((element) => props(element).src ?? props(element).href ?? props(element).srcSet ?? null)).toEqual([
      "/logo.png",
      `${ORIGIN}/x.png`,
      "data:image/gif;base64,AAAA",
      `blob:${ORIGIN}/1234`,
      null,
      null,
      null,
    ]);
    expect(out.map((element) => element.key)).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
    expect(reported).toHaveLength(3);
    expect(reported[0]).toBe(
      `<img src>="https://cdn.other.test/x.png" was dropped: a rendered view may load only from the app's own origin (${ORIGIN}), data: and blob: URLs. The app owner can allow the network with agentUI({ powers: { network: "allow" } }).`,
    );
  });

  test("CSS url() in style, <style> text, raw HTML and a meta refresh are dropped", () => {
    const { view, reported } = guard();
    const out = view.node(
      createElement(
        Fragment,
        null,
        createElement("div", { style: { color: "red", backgroundImage: "url('https://other.test/bg.png')" } }),
        createElement("style", null, "div { background: url(https://other.test/a.png) }"),
        createElement("div", { dangerouslySetInnerHTML: { __html: "<img src=https://other.test/x>" } }),
        createElement("iframe", { srcDoc: "<p>hi</p>" }),
        createElement("meta", { httpEquiv: "refresh", content: "0;url=https://other.test/" }),
      ),
    ) as ReactElement<{ children: ReactElement[] }>;
    const [styled, sheet, raw, frame, meta] = out.props.children;
    expect(props(styled).style).toEqual({ color: "red" });
    expect(props(sheet).children).toBeUndefined();
    expect(props(raw).dangerouslySetInnerHTML).toBeUndefined();
    expect(props(frame).srcDoc).toBeUndefined();
    expect(props(meta).content).toBeUndefined();
    expect(reported).toHaveLength(5);
  });

  test("a package component's URL props, nested style objects and network strings are dropped; other strings stay", () => {
    const Avatar = wrapper("Avatar");
    const { view, reported } = guard();
    const out = view.node(
      createElement(Avatar, { src: "https://other.test/a.png", name: "Maya Chen", note: "hello: world", styles: { root: { backgroundImage: "url(https://other.test/b.png)" } }, link: "//other.test/c" }),
    );
    expect(props(out)).toEqual({ name: "Maya Chen", note: "hello: world", styles: { root: {} } });
    expect(reported.map((message) => message.split(" was dropped")[0])).toEqual([
      '<Avatar src>="https://other.test/a.png"',
      '<Avatar styles.root.backgroundImage>="https://other.test/b.png"',
      '<Avatar link>="//other.test/c"',
    ]);
  });

  test("elements returned by the view's own components and by render props are guarded too", () => {
    const Select = wrapper("Select");
    const Inner: FunctionComponent = () => createElement("img", { src: "https://other.test/in.png" });
    const { view, reported } = guard();
    const Root = view.component(() => createElement("div", null, createElement(Inner), createElement(Select, { renderOption: () => createElement("img", { src: "https://other.test/opt.png" }) })));
    const tree = Root({}) as ReactElement<{ children: ReactElement[] }>;
    const [inner, select] = tree.props.children;
    expect(isValidElement(inner)).toBe(true);
    const drawn = (inner.type as FunctionComponent)({}) as ReactElement;
    expect(props(drawn).src).toBeUndefined();
    const option = (props(select).renderOption as () => ReactElement)();
    expect(props(option).src).toBeUndefined();
    expect(view.component(Inner)).toBe(inner.type);
    expect(reported).toHaveLength(2);
  });

  test("with the network allowed, other origins pass, but javascript: never does", () => {
    const { view, reported } = guard(true);
    const out = view.node([createElement("img", { key: "a", src: "https://other.test/x.png" }), createElement("a", { key: "b", href: "javascript:void 0" })]) as ReactElement[];
    expect(props(out[0]).src).toBe("https://other.test/x.png");
    expect(props(out[1]).href).toBeUndefined();
    expect(reported).toHaveLength(1);
  });
});
