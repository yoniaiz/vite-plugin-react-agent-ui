import type { QuickJSContext, QuickJSDeferredPromise, QuickJSHandle, QuickJSRuntime } from "quickjs-emscripten-core";
import { createElement, Fragment, isValidElement, type FunctionComponent, type ReactNode } from "react";
import { ELEMENT_FACTORY, FRAGMENT } from "./names.ts";
import { discardQuickJS, loadQuickJS } from "./quickjs.ts";

export type BoxError = { message: string; line?: number };
export type BoxResult<T> = { value: T } | { error: BoxError };

export type BoxBudget = {
  steps?: number;
  timeMs?: number;
  memoryBytes?: number;
  stackBytes?: number;
};

export type BoxOptions = {
  capabilities?: Record<string, unknown>;
  budget?: BoxBudget;
};

export type RunOptions = { signal?: AbortSignal };

export type Box = {
  runScript(source: string, options?: RunOptions): Promise<BoxResult<unknown>>;
  defineComponent<P extends object = Record<string, unknown>>(source: string): BoxResult<FunctionComponent<P>>;
  pauseClock<T>(work: Promise<T>): Promise<T>;
  dispose(): void;
};

type Helpers = { kind: QuickJSHandle; id: QuickJSHandle; entries: QuickJSHandle; name: QuickJSHandle };

type Run = { cancelled: boolean; stopped: boolean };

type EventLike = { type: string; target?: unknown; key?: unknown; preventDefault(): void; stopPropagation(): void };

type StopReason = "steps" | "time" | "halted" | "stopped" | undefined;

const DEFAULT_BUDGET: Required<BoxBudget> = {
  steps: 10_000,
  timeMs: 10_000,
  memoryBytes: 64 * 1024 * 1024,
  stackBytes: 128 * 1024,
};

const SCRIPT_FILE = "script.js";
const COMPONENT_FILE = "component.js";
const MAX_DEPTH = 64;
const MAX_VALUES_OUT = 100_000;
const PAUSE_CHECK_MS = 250;
const STOPPED = "Stopped";
const LINE_IN_STACK = /(?:script|component)\.js:(\d+)/;

const PRELUDE = `(() => {
  const { keys: ownKeys, defineProperty, freeze } = Object;
  const isArray = Array.isArray;
  const elements = new WeakSet();
  const ids = new WeakMap();
  let nextId = 1;
  const fragment = freeze({});
  const put = (list, index, value) => defineProperty(list, index, { value, enumerable: true, writable: true, configurable: true });
  globalThis.${FRAGMENT} = fragment;
  globalThis.${ELEMENT_FACTORY} = (type, props, ...children) => {
    const element = freeze({ type, props: props ?? {}, children });
    elements.add(element);
    return element;
  };
  return {
    kind(value) {
      if (value === null) return "null";
      if (value === fragment) return "fragment";
      if (elements.has(value)) return "element";
      if (isArray(value)) return "array";
      if (value instanceof Promise) return "promise";
      if (value instanceof Error) return "error";
      return "object";
    },
    id(value) {
      let id = ids.get(value);
      if (id === undefined) {
        id = nextId++;
        ids.set(value, id);
      }
      return id;
    },
    entries(value, limit) {
      const out = [];
      if (isArray(value)) {
        const length = value.length;
        if (!(length <= limit)) return length;
        for (let index = 0; index < length; index += 1) put(out, index, value[index]);
        return out;
      }
      const names = ownKeys(value);
      if (!(names.length <= limit)) return names.length;
      for (let index = 0; index < names.length; index += 1) {
        const key = String(names[index]);
        put(out, index, [key, value[key]]);
      }
      return out;
    },
    name(value) {
      try {
        const name = value.name;
        return typeof name === "string" ? name : "";
      } catch {
        return "";
      }
    },
  };
})()`;

class BoxThrow extends Error {
  line?: number;

  constructor(error: BoxError) {
    super(error.message);
    this.line = error.line;
  }
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isEventLike(value: object): value is EventLike {
  const record = value as Record<string, unknown>;
  return typeof record.type === "string" && typeof record.preventDefault === "function" && "target" in record;
}

function projectEvent(event: EventLike) {
  const target = (event.target ?? {}) as Record<string, unknown>;
  return {
    type: event.type,
    key: typeof event.key === "string" ? event.key : undefined,
    target: {
      value: typeof target.value === "string" ? target.value : undefined,
      checked: typeof target.checked === "boolean" ? target.checked : undefined,
      name: typeof target.name === "string" ? target.name : undefined,
    },
    preventDefault: () => event.preventDefault(),
    stopPropagation: () => event.stopPropagation(),
  };
}

export async function createBox(options: BoxOptions = {}): Promise<Box> {
  const budget = { ...DEFAULT_BUDGET, ...options.budget };
  const [quickjs, { compileComponent }] = await Promise.all([loadQuickJS(), import("./jsx.ts")]);
  const runtime: QuickJSRuntime = quickjs.newRuntime();
  runtime.setMemoryLimit(budget.memoryBytes);
  runtime.setMaxStackSize(budget.stackBytes);
  const ctx: QuickJSContext = runtime.newContext();

  const liveHandles = new Set<QuickJSHandle>();
  const boxFunctions = new Map<number, WeakRef<(...args: unknown[]) => unknown>>();
  const hostFunctions = new Map<number, WeakRef<(...args: unknown[]) => unknown>>();
  const components = new Map<number, WeakRef<FunctionComponent<object>>>();
  const released = new FinalizationRegistry<{ handle: QuickJSHandle; id: number }>(({ handle, id }) => {
    boxFunctions.delete(id);
    components.delete(id);
    if (liveHandles.delete(handle) && handle.alive) {
      handle.dispose();
    }
  });

  const pendingDeferreds = new Set<QuickJSDeferredPromise>();
  let disposed = false;
  let broken = false;
  let depth = 0;
  let ticks = 0;
  let deadline = Number.POSITIVE_INFINITY;
  let pauses = 0;
  let pausedAt = 0;
  let stopReason: StopReason;
  let activeRun: Run | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  runtime.setInterruptHandler(() => {
    if (disposed) {
      stopReason = "halted";
      return true;
    }
    if (activeRun?.stopped) {
      stopReason = "stopped";
      return true;
    }
    ticks += 1;
    if (ticks > budget.steps) {
      stopReason = "steps";
      return true;
    }
    if (pauses === 0 && Date.now() > deadline) {
      stopReason = "time";
      return true;
    }
    return false;
  });

  const helpers = (() => {
    const prelude = ctx.unwrapResult(ctx.evalCode(PRELUDE, "prelude.js"));
    const result: Helpers = {
      kind: ctx.getProp(prelude, "kind"),
      id: ctx.getProp(prelude, "id"),
      entries: ctx.getProp(prelude, "entries"),
      name: ctx.getProp(prelude, "name"),
    };
    prelude.dispose();
    return result;
  })();

  function enter<T>(fn: () => T): T {
    if (depth === 0 && !activeRun) {
      ticks = 0;
      deadline = Date.now() + budget.timeMs;
      stopReason = undefined;
    }
    depth += 1;
    try {
      return fn();
    } catch (error) {
      if (error instanceof BoxThrow) {
        throw error;
      }
      broken = true;
      disposed = true;
      discardQuickJS();
      throw new BoxThrow({ message: `Error: the box stopped after an internal failure (${error instanceof Error ? error.message : String(error)})` });
    } finally {
      depth -= 1;
      if (depth === 0) {
        pump();
      }
    }
  }

  function pump() {
    if (disposed || depth > 0) {
      return;
    }
    depth += 1;
    try {
      const result = runtime.executePendingJobs();
      if (result.error) {
        result.error.dispose();
      }
    } catch {
      broken = true;
      disposed = true;
      discardQuickJS();
    } finally {
      depth -= 1;
    }
  }

  function toError(errorHandle: QuickJSHandle): BoxError {
    const dumped = ctx.dump(errorHandle) as unknown;
    errorHandle.dispose();
    return describeError(dumped);
  }

  function describeError(dumped: unknown): BoxError {
    if (dumped && typeof dumped === "object") {
      const record = dumped as { name?: unknown; message?: unknown; stack?: unknown; line?: unknown };
      const name = typeof record.name === "string" ? record.name : "Error";
      let message = typeof record.message === "string" ? record.message : String(dumped);
      if (name === "InternalError" && message === "interrupted") {
        message =
          stopReason === "time"
            ? "Time limit exceeded"
            : stopReason === "halted"
              ? "The box was disposed"
              : stopReason === "stopped"
                ? STOPPED
                : "Step budget exceeded";
      } else {
        message = `${name}: ${message}`;
      }
      const stackLine = typeof record.stack === "string" ? LINE_IN_STACK.exec(record.stack) : null;
      const line = typeof record.line === "number" ? record.line : stackLine ? Number(stackLine[1]) : undefined;
      return { message, line };
    }
    return { message: `Error: ${String(dumped)}` };
  }

  function callHelper(helper: QuickJSHandle, ...args: QuickJSHandle[]): QuickJSHandle {
    const result = ctx.callFunction(helper, ctx.undefined, ...args);
    if (result.error) {
      throw new BoxThrow(toError(result.error));
    }
    return result.value;
  }

  function boxId(handle: QuickJSHandle): number {
    const idHandle = callHelper(helpers.id, handle);
    const id = ctx.getNumber(idHandle);
    idHandle.dispose();
    return id;
  }

  function toBox(value: unknown, seen = new Map<object, QuickJSHandle>(), level = 0): QuickJSHandle {
    if (level > MAX_DEPTH) {
      throw new BoxThrow({ message: "Error: value is nested too deeply to pass into the box" });
    }
    switch (typeof value) {
      case "undefined":
        return ctx.undefined;
      case "boolean":
        return value ? ctx.true : ctx.false;
      case "number":
        return ctx.newNumber(value);
      case "string":
        return ctx.newString(value);
      case "bigint":
        return ctx.newBigInt(value);
      case "symbol":
        return ctx.undefined;
      case "function":
        return boxFunctionFor(value as (...args: unknown[]) => unknown);
    }
    if (value === null) {
      return ctx.null;
    }
    const object = value as object;
    const known = seen.get(object);
    if (known) {
      return known.dup();
    }
    if (typeof (object as { then?: unknown }).then === "function") {
      return boxPromiseFor(object as PromiseLike<unknown>);
    }
    if (Array.isArray(object)) {
      const array = ctx.newArray();
      seen.set(object, array);
      object.forEach((item, index) => {
        const itemHandle = toBox(item, seen, level + 1);
        ctx.setProp(array, index, itemHandle);
        itemHandle.dispose();
      });
      seen.delete(object);
      return array;
    }
    if (isValidElement(object)) {
      return ctx.newHostRef(object).handle;
    }
    if (object instanceof Error) {
      return ctx.newError({ name: object.name, message: object.message });
    }
    if (isPlainObject(object)) {
      const record = ctx.newObject();
      seen.set(object, record);
      for (const [key, item] of Object.entries(object)) {
        const itemHandle = toBox(item, seen, level + 1);
        ctx.setProp(record, key, itemHandle);
        itemHandle.dispose();
      }
      seen.delete(object);
      return record;
    }
    if (isEventLike(object)) {
      return toBox(projectEvent(object), seen, level + 1);
    }
    return ctx.newHostRef(object).handle;
  }

  function hostErrorToBox(error: unknown): QuickJSHandle {
    if (error instanceof BoxThrow) {
      return ctx.newError(error.message);
    }
    if (error instanceof Error) {
      return ctx.newError({ name: error.name, message: error.message });
    }
    return ctx.newError(String(error));
  }

  function boxFunctionFor(fn: (...args: unknown[]) => unknown): QuickJSHandle {
    const run = activeRun;
    const handle = ctx.newFunction(fn.name || "hostFunction", (...argHandles) => {
      let result: unknown;
      try {
        const args = argHandles.map((argHandle) => fromBox(argHandle));
        result = fn(...args);
      } catch (error) {
        return { error: hostErrorToBox(error) };
      }
      if (result && typeof (result as { then?: unknown }).then === "function") {
        return boxPromiseFor(result as PromiseLike<unknown>, run ?? activeRun);
      }
      return toBox(result);
    });
    hostFunctions.set(boxId(handle), new WeakRef(fn));
    return handle;
  }

  function boxPromiseFor(promise: PromiseLike<unknown>, run = activeRun): QuickJSHandle {
    const deferred = ctx.newPromise();
    pendingDeferreds.add(deferred);
    const settle = (settleFn: () => void) => {
      if (disposed || run?.cancelled) {
        return;
      }
      settleFn();
      pendingDeferreds.delete(deferred);
      deferred.dispose();
      try {
        enter(() => undefined);
      } catch {
        return;
      }
    };
    promise.then(
      (value) =>
        settle(() => {
          let valueHandle: QuickJSHandle;
          try {
            valueHandle = toBox(value);
          } catch (error) {
            const errorHandle = ctx.newError(error instanceof Error ? error.message : String(error));
            deferred.reject(errorHandle);
            errorHandle.dispose();
            return;
          }
          deferred.resolve(valueHandle);
          valueHandle.dispose();
        }),
      (error: unknown) =>
        settle(() => {
          const errorHandle = hostErrorToBox(error);
          deferred.reject(errorHandle);
          errorHandle.dispose();
        }),
    );
    return deferred.handle.dup();
  }

  type OutBudget = { left: number };

  function fromBox(handle: QuickJSHandle, seen = new Map<number, unknown>(), level = 0, budget: OutBudget = { left: MAX_VALUES_OUT }): unknown {
    if (level > MAX_DEPTH) {
      throw new BoxThrow({ message: "Error: value is nested too deeply to pass out of the box" });
    }
    const type = ctx.typeof(handle);
    switch (type) {
      case "undefined":
      case "symbol":
        return undefined;
      case "number":
        return ctx.getNumber(handle);
      case "string":
        return ctx.getString(handle);
      case "boolean":
        return ctx.dump(handle) as boolean;
      case "bigint":
        return ctx.getBigInt(handle);
      case "function":
        return hostFunctionFor(handle);
    }

    const hostRef = ctx.toHostRef<object>(handle);
    if (hostRef) {
      const hostValue = hostRef.value;
      hostRef.dispose();
      return hostValue;
    }

    const kindHandle = callHelper(helpers.kind, handle);
    const kind = ctx.getString(kindHandle);
    kindHandle.dispose();

    if (kind === "null") {
      return null;
    }
    if (kind === "fragment") {
      return Fragment;
    }
    if (kind === "promise") {
      return hostPromiseFor(handle);
    }
    if (kind === "error") {
      return new BoxThrow(describeError(ctx.dump(handle)));
    }

    const id = boxId(handle);
    if (seen.has(id)) {
      return seen.get(id);
    }

    if (kind === "element") {
      return elementFromBox(handle, seen, level, budget);
    }

    const entries = entriesOf(handle, budget);
    try {
      const length = ctx.getLength(entries) ?? 0;
      if (kind === "array") {
        const array: unknown[] = [];
        seen.set(id, array);
        for (let index = 0; index < length; index += 1) {
          array.push(withProp(entries, index, (item) => fromBox(item, seen, level + 1, budget)));
        }
        return array;
      }
      const record: Record<string, unknown> = {};
      seen.set(id, record);
      for (let index = 0; index < length; index += 1) {
        withProp(entries, index, (pair) => {
          const key = withProp(pair, 0, (keyHandle) => ctx.getString(keyHandle));
          const value = withProp(pair, 1, (item) => fromBox(item, seen, level + 1, budget));
          Object.defineProperty(record, key, { value, enumerable: true, writable: true, configurable: true });
        });
      }
      return record;
    } finally {
      entries.dispose();
    }
  }

  function withProp<T>(handle: QuickJSHandle, key: number | string, use: (item: QuickJSHandle) => T): T {
    const item = ctx.getProp(handle, key);
    try {
      return use(item);
    } finally {
      item.dispose();
    }
  }

  function entriesOf(handle: QuickJSHandle, budget: OutBudget): QuickJSHandle {
    const limit = ctx.newNumber(budget.left);
    let entries: QuickJSHandle;
    try {
      entries = callHelper(helpers.entries, handle, limit);
    } finally {
      limit.dispose();
    }
    if (ctx.typeof(entries) === "number") {
      const count = ctx.getNumber(entries);
      entries.dispose();
      throw new BoxThrow({ message: `RangeError: value is too large to pass out of the box (${count} items; at most ${MAX_VALUES_OUT} in all)` });
    }
    budget.left -= ctx.getLength(entries) ?? 0;
    return entries;
  }

  function elementFromBox(handle: QuickJSHandle, seen: Map<number, unknown>, level: number, budget: OutBudget): ReactNode {
    const type = withProp(handle, "type", (typeHandle) => {
      if (ctx.typeof(typeHandle) === "function") {
        return hostFunctions.get(boxId(typeHandle))?.deref() ?? componentFor(typeHandle);
      }
      return fromBox(typeHandle, seen, level + 1, budget);
    });
    const props = (withProp(handle, "props", (propsHandle) => fromBox(propsHandle, seen, level + 1, budget)) ?? {}) as Record<string, unknown>;
    const children = (withProp(handle, "children", (childrenHandle) => fromBox(childrenHandle, seen, level + 1, budget)) ?? []) as ReactNode[];

    if (typeof type !== "string" && typeof type !== "function" && type !== Fragment) {
      throw new BoxThrow({ message: `TypeError: element type must be a tag name, a component or a fragment, got ${typeof type}` });
    }
    return createElement(type as string, props, ...children);
  }

  function callBoxFunction(handle: QuickJSHandle, thisValue: unknown, args: unknown[]): unknown {
    if (disposed) {
      throw new BoxThrow({ message: "Error: the box was disposed" });
    }
    return enter(() => {
      const thisHandle = toBox(thisValue);
      const argHandles = args.map((arg) => toBox(arg));
      const result = ctx.callFunction(handle, thisHandle, argHandles);
      thisHandle.dispose();
      argHandles.forEach((argHandle) => argHandle.dispose());
      if (result.error) {
        throw new BoxThrow(toError(result.error));
      }
      const value = fromBox(result.value);
      result.value.dispose();
      return value;
    });
  }

  function hostFunctionFor(handle: QuickJSHandle): (...args: unknown[]) => unknown {
    const id = boxId(handle);
    const hostFn = hostFunctions.get(id)?.deref();
    if (hostFn) {
      return hostFn;
    }
    const cached = boxFunctions.get(id)?.deref();
    if (cached) {
      return cached;
    }
    const kept = handle.dup();
    liveHandles.add(kept);
    const wrapper = function (this: unknown, ...args: unknown[]) {
      return callBoxFunction(kept, this, args);
    };
    boxFunctions.set(id, new WeakRef(wrapper));
    released.register(wrapper, { handle: kept, id });
    return wrapper;
  }

  function componentFor(handle: QuickJSHandle): FunctionComponent<object> {
    const id = boxId(handle);
    const cached = components.get(id)?.deref();
    if (cached) {
      return cached;
    }
    const call = hostFunctionFor(handle);
    const component: FunctionComponent<object> = (props) => call(props) as ReactNode;
    const nameHandle = callHelper(helpers.name, handle);
    component.displayName = ctx.getString(nameHandle) || "BoxComponent";
    nameHandle.dispose();
    components.set(id, new WeakRef(component));
    return component;
  }

  function hostPromiseFor(handle: QuickJSHandle): Promise<unknown> {
    const settled = ctx.resolvePromise(handle);
    pump();
    return settled.then((result) => {
      if (result.error) {
        throw new BoxThrow(toError(result.error));
      }
      const value = fromBox(result.value);
      result.value.dispose();
      return value;
    });
  }

  for (const [name, value] of Object.entries(options.capabilities ?? {})) {
    const handle = toBox(value);
    ctx.setProp(ctx.global, name, handle);
    handle.dispose();
  }

  async function runScriptNow(source: string, signal?: AbortSignal): Promise<BoxResult<unknown>> {
    if (disposed) {
      return { error: { message: "Error: the box was disposed" } };
    }
    if (signal?.aborted) {
      return { error: { message: STOPPED } };
    }
    const run: Run = { cancelled: false, stopped: false };
    let onAbort: (() => void) | undefined;
    ticks = 0;
    deadline = Date.now() + budget.timeMs;
    stopReason = undefined;
    activeRun = run;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const evaluated = enter(() => ctx.evalCode(`(async () => {${source}\n})()`, SCRIPT_FILE));
      if (evaluated.error) {
        return { error: toError(evaluated.error) };
      }
      const resultPromise = hostPromiseFor(evaluated.value);
      evaluated.value.dispose();
      const timeLimit = new Promise<never>((_, reject) => {
        const arm = () => {
          timer = setTimeout(() => {
            if (pauses > 0 || Date.now() < deadline) {
              arm();
              return;
            }
            stopReason = "time";
            reject(new BoxThrow({ message: "Time limit exceeded" }));
          }, pauses > 0 ? PAUSE_CHECK_MS : Math.max(0, deadline - Date.now()));
        };
        arm();
      });
      const stop = new Promise<never>((_, reject) => {
        onAbort = () => {
          run.stopped = true;
          reject(new BoxThrow({ message: STOPPED }));
        };
        signal?.addEventListener("abort", onAbort, { once: true });
      });
      const value = await Promise.race([resultPromise, timeLimit, stop]);
      return { value };
    } catch (error) {
      run.cancelled = true;
      if (error instanceof BoxThrow) {
        return { error: { message: error.message, line: error.line } };
      }
      return { error: { message: error instanceof Error ? error.message : String(error) } };
    } finally {
      clearTimeout(timer);
      if (onAbort) {
        signal?.removeEventListener("abort", onAbort);
      }
      activeRun = undefined;
    }
  }

  return {
    runScript(source, runOptions) {
      const next = queue.then(() => runScriptNow(source, runOptions?.signal));
      queue = next.catch(() => undefined);
      return next;
    },

    defineComponent<P extends object>(source: string): BoxResult<FunctionComponent<P>> {
      if (disposed) {
        return { error: { message: "Error: the box was disposed" } };
      }
      const compiled = compileComponent(source);
      if ("error" in compiled) {
        return compiled;
      }
      try {
        return enter(() => {
          const evaluated = ctx.evalCode(`(() => {${compiled.code}\n;return ${compiled.name};})()`, COMPONENT_FILE);
          if (evaluated.error) {
            return { error: toError(evaluated.error) };
          }
          if (ctx.typeof(evaluated.value) !== "function") {
            evaluated.value.dispose();
            return { error: { message: `TypeError: ${compiled.name} is not a function component` } };
          }
          const component = componentFor(evaluated.value) as FunctionComponent<P>;
          evaluated.value.dispose();
          return { value: component };
        });
      } catch (error) {
        if (error instanceof BoxThrow) {
          return { error: { message: error.message, line: error.line } };
        }
        throw error;
      }
    },

    pauseClock(work) {
      if (pauses++ === 0) {
        pausedAt = Date.now();
      }
      return work.finally(() => {
        if (--pauses === 0) {
          deadline += Date.now() - pausedAt;
        }
      });
    },

    dispose() {
      disposed = true;
      if (broken || !ctx.alive) {
        return;
      }
      for (const deferred of pendingDeferreds) {
        deferred.dispose();
      }
      pendingDeferreds.clear();
      for (const handle of liveHandles) {
        if (handle.alive) {
          handle.dispose();
        }
      }
      liveHandles.clear();
      try {
        for (const helper of Object.values(helpers)) helper.dispose();
        ctx.dispose();
        runtime.dispose();
      } catch {
        broken = true;
        discardQuickJS();
      }
    },
  };
}
