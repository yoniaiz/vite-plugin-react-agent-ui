# Surfaces: where rendered UI goes

Task 09, 2026-12-06. This is for the user to judge the four places a view can appear: the side panel, a marked div, a chat message, and in place next to an existing component (an experiment behind a flag). The screenshots come from the demo app's e2e run (`apps/demo/e2e/agent-surfaces.spec.ts`, dev mode).

## One idea, three cases

Every view sits in a **surface**, and every surface draws the same frame: title, "Made by the assistant", Keep, Undo, Close, building and error states, tabs.

| Case | How the agent asks | Where it lives in React | Where it sits in the DOM |
| --- | --- | --- | --- |
| Overlay (panel, modal) | `surface: "panel"` (default) or `"modal"` | the route mount, beside the app's routes | a portal at the end of `body` |
| Marked div | `surface: "<name>"` | the div itself, transformed at build time | inside the div |
| In place (flag) | `surface: { beside: "<words>" }` | the route mount | a portal into a `div` the host inserts after the neighbour |

- **Marked div.** The developer writes `<div data-agent-surface="dashboard" />` and imports nothing. The plugin's transform renames that one element to a small mount component that renders the same `div` with the same attributes. The mount is part of the app's tree at that spot, so a view drawn there has the theme, the router, and any provider above it.
  - Without the plugin, the div stays an ordinary empty div.
  - A div that appears later (a new chat message) registers itself when it mounts.
- **Choosing.** `see_screen` lists `surfaces` only when the page has marked divs, with name and size, for example `"dashboard": in the page, 992 × 0 px`.
  - The agent renders there by name. The panel stays the default.
  - A wrong name fails and lists the surfaces on screen.
  - When two divs share a name, the first in page order is used.

## Side panel

![The side panel](../../../apps/demo/screenshots/side-panel-agent.png)

This is unchanged from 07: it overlays the right 420 px of the page. The new problem found here is that **the panel covers in-page surfaces**. With a view in the panel and another in a marked div, the marked view's Keep, Undo and Close sit under the panel (top right of the next screenshot). Both of this task's keep tests had to keep the marked view before opening the panel. The panel's title also gets shorter, because Keep takes room in the 420 px bar ("Overd…").

![A kept panel view restored after reload, covering the marked view's buttons](../../../apps/demo/screenshots/surface-kept-panel.png)

## A marked div (Dashboard)

![A view in the dashboard's marked div](../../../apps/demo/screenshots/surface-dashboard.png)

- The view uses the app's own `SectionCard`, `Group`, `Text` and `Button`. The button has the theme's brand color (`rgb(65, 85, 240)`). "Open customers" calls the app's `useNavigate` and the app goes to `/customers`.
- **Card in a card.** The frame draws its own border, so a view written as a `SectionCard` shows a card inside a card. In the panel the frame has no visible box around it, so this looks fine there. In the page it reads as two boxes.
- **No spacing from the page.** The demo placed the div right after a grid. The frame's own 12 px margin is the only gap, and it does not follow the app's spacing scale (the grid above uses Mantine's `lg`).
- **Leaving and coming back.** When the person leaves the screen, the view unmounts with it, and it shows again on return. The view lives for the session, but its local state starts over.

## Inside a chat message (Support, chatscope)

![Views inside two chat messages](../../../apps/demo/screenshots/surface-chat.png)

- **The demo change.** The div is written once in the message template: ``<div data-agent-surface={`message ${message.id}`} />``. Each message is its own surface. After the person sends "Can I pay by card?" and the reply arrives, `see_screen` lists `message msg_1`, `msg_2` and `msg_3`, and the agent renders into `msg_3`. Several surfaces with different names work on one screen.
- **One deviation in the demo.** chatscope's `Message` keeps only one content child and drops any other child. `Message.TextContent` also shows its `children` in place of its `text`. So the text moved from the `text` prop to children, next to the div: `<Message.TextContent>{message.text}<div … /></Message.TextContent>`. The demo still imports nothing from this project.
- Problems met:
  - **The chat does not scroll to a view.** chatscope scrolls to the bottom when a message is added, not when a message grows. The second view ("How to pay") is cut off below the fold until the person scrolls. In the first message the view pushes the message text up out of sight.
  - **The bubble's width and color.** The view takes the bubble's width, which is capped by chatscope, and it sits on the bubble's blue background with the frame's light surface inside it. The frame works there, but it looks like a pasted card more than part of the message.
  - **Every message gets a surface.** That includes the person's own messages. An app that wants surfaces only in the assistant's replies would write the div only there.

## In place, next to an existing component (flag: `agentUI({ experimental: { inPlace: true } })`)

![A view beside "Revenue by month"](../../../apps/demo/screenshots/surface-in-place.png)

- **How it works.** `surface: { beside: "Revenue by month" }` finds the heading, or else a control, with those words. It takes the box that heading opens, which is the card here, and inserts one `div[data-agent-ui-in-place]` right after it. The view draws into that div through a portal from the route mount, in the same frame. `render` returns the same `shown` and `layout` facts (`empty: false, overflows: false`).
- **Undo.** The frame's Undo, `undo()` or `remove(id)` removes the inserted div. The test compares `main`'s `innerHTML` and every card's bounding box before the render and after the undo: they are identical, both after the frame's Undo and after `remove`.
- **Only behind the flag.** Without the flag the `run` description does not mention `beside`, and `{ beside }` is refused.
- Problems met:
  - **It becomes a grid cell.** The card sits in a 2-column CSS grid, so the inserted div is a third grid item. "Overdue invoices" drops to the next row and the page reflows under it. That is the opposite of "next to without disturbing". Doing better means reading the parent's layout: span the row, place it after the row, or not place it at all.
  - **Misaligned top.** The frame's 12 px margin pushes the view below the top of the row it shares.
  - **It does not follow the page.** If the neighbour unmounts (navigation, a list re-keying), the inserted div goes with it and the view disappears. This experiment does not re-anchor it, and in-place views cannot be kept.
  - **Foreign DOM inside the app's tree.** React leaves the extra div alone in this demo. A parent that re-renders its children by index, or a library that measures its children, could count it.

## Keep

- **What Keep does.** Keep is a toggle in the frame. It stores `{ key, title, source, surface, savedAt }` in `localStorage` under `agent-ui:kept`. Props given with `update`, the view's data, and live values are never stored.
- **After a reload**, kept views come back in their surface: the panel, or a marked div once it is on screen. The bridge loads the renderer at startup only when something is kept, so a page with nothing kept still pays nothing.
- **When the code changes.** A kept view that no longer checks against the current vocabulary is dropped from storage. A notice says so in the person's words, for example "The kept view “Pill view” was removed: it uses `<Pill>`, which the app no longer has." The plugin's test renames a component in a fixture app's code to show this. In dev the plugin now also reloads the component table when a file changes.
- **Secrets.** Keep refuses when the view's source contains the value of a password field, a card field, or a field or text inside `data-agent-secret`, and the frame says why. The same check runs again when the agent replaces a kept view.
- **Undo and remove** take a view out of keep as well. Close only hides it.

## URLs in rendered views

- **The rule.** A view may load only from the app's own origin, `data:` and `blob:`, unless the owner sets `powers: { network: "allow" }`. `javascript:` is always dropped.
- **Where it is enforced.** A guard walks each view's element tree before React sees it: the agent's components, the elements they return, elements inside props, and what render props return. It drops these, and the render answer lists each one under `warnings` with `kind: "url-dropped"` and the reason:
  - URL attributes: `src`, `srcSet`, `href`, `poster`, `action`, `formAction`, `ping`, `xlinkHref`, …;
  - CSS `url()`, `image-set()` and `@import`, in `style` objects and in `<style>` text;
  - a `meta` refresh URL;
  - a package component's URL-named props (`Avatar src`) and any of its string props that start with a network scheme.
- **Raw HTML.** `dangerouslySetInnerHTML` and `srcDoc` are always dropped. They would carry URLs, and with `srcDoc` page scripts, past every other check.
- **The test.** An `<img>`, an `Avatar src`, a CSS background and a link to another origin make no request in Playwright's request log, in dev and under the strict-CSP production build. With the switch pre-allowed, the image is requested.
- **Not covered.** A package component that builds a URL from props that are not URLs (for example an avatar service URL built from an email) is not caught. That belongs with the security review.
