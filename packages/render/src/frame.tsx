import { Component, useEffect, useId, useLayoutEffect, useRef, type ComponentType, type CSSProperties, type ErrorInfo, type ReactNode } from "react";
import type { FrameTokens } from "./tokens.ts";

export type SurfaceKind = "panel" | "modal" | "inline";

export type ViewStatus = "building" | "ready" | "error";

export interface FrameView {
  id: string;
  title: string;
  status: ViewStatus;
  token: number;
  component?: ComponentType<Record<string, unknown>>;
  props?: Record<string, unknown>;
  error?: { message: string };
  kept?: string;
  keepable?: boolean;
}

export interface Notice {
  id: number;
  text: string;
}

export interface SurfaceProps {
  kind: SurfaceKind;
  surface: string;
  label: string;
  open: boolean;
  views: FrameView[];
  activeId: string | undefined;
  tokens: FrameTokens;
  onSelect(id: string): void;
  onUndo(id: string): void;
  onKeep(id: string): void;
  onClose(surface: string): void;
  onCommitted(id: string, token: number): void;
  onError(id: string, token: number, error: unknown, componentStack: string): void;
  onContent(id: string, element: HTMLElement | null): void;
  onViewport(surface: string, element: HTMLElement | null): void;
  onMounted(id: string, token: number, mounted: boolean): void;
}

interface BoundaryProps {
  children: ReactNode;
  onError(error: unknown, componentStack: string): void;
}

const PANEL_WIDTH = "420px";
const MARK = "Made by the assistant";
const CLOSE_LABEL: Record<SurfaceKind, string> = {
  panel: "Close assistant panel",
  modal: "Close assistant dialog",
  inline: "Close assistant view",
};

class ViewBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    this.props.onError(error, info.componentStack ?? "");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

interface SignalProps {
  id: string;
  token: number;
  surface: SurfaceProps;
}

function Committed({ id, token, surface }: SignalProps) {
  useLayoutEffect(() => {
    surface.onCommitted(id, token);
  }, [id, token]);
  return null;
}

function Lifetime({ id, token, surface }: SignalProps) {
  useEffect(() => {
    surface.onMounted(id, token, true);
    return () => surface.onMounted(id, token, false);
  }, [id, token]);
  return null;
}

function Building({ title }: { title: string }) {
  return (
    <div className="aui-state" role="status" aria-busy="true" aria-live="polite">
      <strong>Building “{title}”…</strong>
      <div className="aui-skeleton" style={{ width: "72%" }} />
      <div className="aui-skeleton" style={{ width: "54%" }} />
      <div className="aui-skeleton" style={{ width: "64%" }} />
    </div>
  );
}

function Failed({ message }: { message: string }) {
  return (
    <div className="aui-state" role="status" aria-live="polite">
      <strong>This view couldn’t be shown.</strong>
      <span>The assistant has been told what went wrong and can try again.</span>
      <details>
        <summary>Details</summary>
        <pre>{message}</pre>
      </details>
    </div>
  );
}

function ViewBody({ view, surface }: { view: FrameView; surface: SurfaceProps }) {
  const { id, token } = view;
  if (view.status === "building") return <Building title={view.title} />;
  if (view.status === "error" || !view.component) return <Failed message={view.error?.message ?? "Unknown error"} />;
  const Content = view.component;
  return (
    <ViewBoundary key={token} onError={(error, stack) => surface.onError(id, token, error, stack)}>
      <Content {...view.props} />
      <Committed id={id} token={token} surface={surface} />
      <Lifetime id={id} token={token} surface={surface} />
    </ViewBoundary>
  );
}

export function frameStyle(tokens: FrameTokens): CSSProperties {
  return {
    "--aui-accent": tokens.accent,
    "--aui-surface": tokens.surface,
    "--aui-text": tokens.text,
    "--aui-muted": tokens.muted,
    "--aui-border": tokens.border,
    "--aui-radius": tokens.radius,
    "--aui-font": tokens.font,
    "--aui-panel-width": PANEL_WIDTH,
    zIndex: tokens.zIndex,
  } as CSSProperties;
}

function Frame(props: SurfaceProps & { titleId: string }) {
  const { kind, views, activeId, titleId } = props;
  const active = views.find((view) => view.id === activeId) ?? views[views.length - 1];
  return (
    <>
      <div className="aui-bar">
        <span className="aui-mark" title="This view was made by an AI assistant, not by the app">
          <span aria-hidden="true">✦</span>
          {MARK}
        </span>
        <h2 className="aui-title" id={titleId}>
          {active.title}
        </h2>
        {active.keepable && (
          <button
            type="button"
            className="aui-button"
            aria-pressed={Boolean(active.kept)}
            onClick={() => props.onKeep(active.id)}
            aria-label={`${active.kept ? "Kept" : "Keep"} “${active.title}” in this browser`}
            title={active.kept ? "Kept in this browser; press to stop keeping it" : "Keep this view in this browser, so it comes back after a reload"}
          >
            {active.kept ? "Kept" : "Keep"}
          </button>
        )}
        <button type="button" className="aui-button" onClick={() => props.onUndo(active.id)} aria-label={`Undo the assistant's last change to ${active.title}`}>
          <span aria-hidden="true">↶</span> Undo
        </button>
        <button type="button" className="aui-button" onClick={() => props.onClose(props.surface)} aria-label={CLOSE_LABEL[kind]}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      {views.length > 1 && (
        <div className="aui-tabs" role="tablist" aria-label="Assistant views">
          {views.map((view) => (
            <button
              key={view.id}
              type="button"
              role="tab"
              id={`aui-tab-${view.id}`}
              aria-selected={view.id === active.id}
              aria-controls={`aui-view-${view.id}`}
              className="aui-tab"
              onClick={() => props.onSelect(view.id)}
            >
              {view.title}
            </button>
          ))}
        </div>
      )}
      <div className="aui-viewport" ref={(element) => props.onViewport(props.surface, element)}>
        {views.map((view) => (
          <div
            key={view.id}
            id={`aui-view-${view.id}`}
            role={views.length > 1 ? "tabpanel" : undefined}
            aria-labelledby={views.length > 1 ? `aui-tab-${view.id}` : titleId}
            data-agent-ui-view={view.id}
            hidden={view.id !== active.id}
            ref={(element) => props.onContent(view.id, element)}
          >
            <ViewBody view={view} surface={props} />
          </div>
        ))}
      </div>
    </>
  );
}

export function Surface(props: SurfaceProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = `aui-title-${useId()}`;
  const { kind, open, onClose, surface } = props;

  useEffect(() => {
    if (kind !== "modal" || !open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose(surface);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [kind, open, onClose, surface]);

  if (props.views.length === 0) return null;
  if (kind === "modal") {
    return (
      <div className="aui-backdrop" style={frameStyle(props.tokens)} data-agent-ui-surface="modal" hidden={!open}>
        <div className="aui-modal" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={dialog}>
          <Frame {...props} titleId={titleId} />
        </div>
      </div>
    );
  }
  if (kind === "inline") {
    return (
      <section className="aui-inline" style={frameStyle(props.tokens)} aria-label={`Assistant view in ${props.label}`} data-agent-ui-surface={surface} hidden={!open}>
        <Frame {...props} titleId={titleId} />
      </section>
    );
  }
  return (
    <aside className="aui-panel" style={frameStyle(props.tokens)} aria-label="Assistant panel" data-agent-ui-surface="panel" hidden={!open}>
      <Frame {...props} titleId={titleId} />
    </aside>
  );
}

export function Notices({ notices, tokens, onDismiss }: { notices: Notice[]; tokens: FrameTokens; onDismiss(id: number): void }) {
  if (notices.length === 0) return null;
  return (
    <div className="aui-notices" style={frameStyle(tokens)} data-agent-ui-notices="">
      {notices.map((notice) => (
        <div key={notice.id} className="aui-notice" role="status">
          <span className="aui-mark" aria-hidden="true">
            ✦
          </span>
          <span className="aui-notice-text">{notice.text}</span>
          <button type="button" className="aui-button" onClick={() => onDismiss(notice.id)} aria-label="Dismiss this notice">
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      ))}
    </div>
  );
}
