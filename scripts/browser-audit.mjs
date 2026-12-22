// Functions that run inside the page under test. Playwright sends each one on
// its own, so none may use anything declared outside its body, except what
// installHelpers puts on the page first.

export function installHelpers() {
  const areas = "[popover], nav, header, footer, main, aside, section[id]";

  globalThis.pageCheck = {
    // Elements the keyboard has already reached.
    visited: new WeakSet(),
    // Names an element and the region it sits in, so a failure can be found.
    describe(element) {
      if (element === document.body || element === document.documentElement) return `<${element.localName}>`;
      const text = (element.textContent.trim() || element.ariaLabel || "").replace(/\s+/g, " ").slice(0, 30);
      const own = `<${element.localName}${element.id ? `#${element.id}` : ""}>${text ? ` "${text}"` : ""}`;
      const area = element.parentElement?.closest(areas);
      if (!area) return own;
      const label = area.id ? `#${area.id}` : area.ariaLabel ? ` "${area.ariaLabel}"` : "";
      return `${own} in ${area.localName}${label}`;
    },
  };
}

export async function settle() {
  await document.fonts.ready;
  window.scrollTo({ top: 0, behavior: "instant" });
}

export function auditLayout({ scope, gutter, hitSize }) {
  const { describe } = globalThis.pageCheck;
  const root = document.querySelector(scope);
  const width = document.documentElement.clientWidth;
  const found = new Map();
  const report = (check, element, detail) => {
    const entry = { check, element: describe(element), detail };
    found.set(JSON.stringify(entry), entry);
  };

  const shown = (element) => {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = element.getBoundingClientRect();
    // One pixel boxes are screen reader text; boxes above the page are parked skip links.
    return box.width > 1 && box.height > 1 && box.bottom + window.scrollY > 0;
  };

  // Ancestors that scroll or clip sideways, nearest first. The page itself and
  // floating panels do not count: content that leaves them is a defect.
  const clippers = (from) => {
    const list = [];
    for (let node = from; node && node !== document.body; node = node.parentElement) {
      if (node === document.documentElement || node.matches("[popover], dialog")) continue;
      if (getComputedStyle(node).overflowX !== "visible") list.push(node);
    }
    return list;
  };
  // A box is cut by its ancestors; text is also cut by the element that holds it.
  const clipped = (element) => clippers(element.parentElement).length > 0;
  const scrolls = (frame) => /auto|scroll/.test(getComputedStyle(frame).overflowX) && frame.scrollWidth > frame.clientWidth;
  const exceeds = (box, frame) => {
    const edge = frame.getBoundingClientRect();
    return box.left < edge.left - 0.5 || box.right > edge.right + 0.5;
  };
  // Inside a scroller or cut by a frame, a box sets its own distance to the screen.
  const framed = (box, from) => clippers(from).some((frame) => scrolls(frame) || exceeds(box, frame));
  const truncates = (element) => {
    const style = getComputedStyle(element);
    return style.textOverflow === "ellipsis" || style.webkitLineClamp !== "none";
  };
  // The frame that hides part of a box for good: the reader cannot scroll to it
  // and no ellipsis says there is more. Decoration may be cut.
  const cutBy = (box, from) => {
    if (from.closest("[aria-hidden=true], [inert]")) return null;
    let { left, right } = box;
    for (const frame of clippers(from)) {
      if (!exceeds({ left, right }, frame)) continue;
      if (!scrolls(frame)) return truncates(frame) || truncates(from) ? null : frame;
      const edge = frame.getBoundingClientRect();
      left = Math.max(left, edge.left);
      right = Math.min(right, edge.right);
    }
    return null;
  };
  const leavesScreen = (box) => box.right > width + 0.5 || box.left < -0.5;
  const span = (box) => `spans ${Math.round(box.left)} to ${Math.round(box.right)} of ${width}`;

  // The page's own header, not a header inside its content.
  const banner = "header:not(:is(article, aside, main, nav, section) header)";

  const elements = [root, ...root.querySelectorAll("*")].filter(
    (element) => !element.closest("svg *") && shown(element),
  );

  const past = elements.filter((element) => leavesScreen(element.getBoundingClientRect()) && !clipped(element));
  // Report the innermost offender, not every ancestor it stretches.
  for (const element of past) {
    if (past.some((other) => other !== element && element.contains(other))) continue;
    report("overflow", element, span(element.getBoundingClientRect()));
  }
  for (const panel of elements.filter((element) => element.matches("[popover], dialog"))) {
    if (panel.scrollWidth > panel.clientWidth) report("overflow", panel, `scrolls sideways to ${panel.scrollWidth}`);
  }

  // One box per rendered line of text, cut to what its containers let through.
  const lines = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!node.data.trim() || element.closest("script, style, svg") || !shown(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const size = parseFloat(getComputedStyle(element).fontSize);
    const frames = clippers(element).map((frame) => frame.getBoundingClientRect());
    for (const rect of range.getClientRects()) {
      const frame = rect.width > 1 && cutBy(rect, element);
      if (frame) report("overflow", element, `text cut off by ${describe(frame)}`);
      // A header has to fit, so an ellipsis does not excuse it there.
      if (element.closest(banner) && clippers(element).some((box) => truncates(box) && exceeds(rect, box))) {
        report("header fit", element, "text cut short");
      }
      // Trimmed to the font size, so tight leading does not count as a collision.
      const inset = Math.max(0, (rect.height - size) / 2);
      const line = {
        node,
        element,
        framed: framed(rect, element),
        left: Math.max(rect.left, ...frames.map((frame) => frame.left)),
        right: Math.min(rect.right, ...frames.map((frame) => frame.right)),
        top: Math.max(rect.top + inset, ...frames.map((frame) => frame.top)),
        bottom: Math.min(rect.bottom - inset, ...frames.map((frame) => frame.bottom)),
      };
      if (line.right - line.left > 1 && line.bottom - line.top > 1) lines.push(line);
    }
  }
  // Text can spill out of a box that itself stays on screen.
  for (const line of lines) {
    if (leavesScreen(line) && !past.includes(line.element)) {
      report("overflow", line.element, `text ${span(line)}`);
    }
  }
  if (root === document.body && document.documentElement.scrollWidth > width && found.size === 0) {
    report("overflow", document.body, `page scrolls to ${document.documentElement.scrollWidth}`);
  }

  lines.forEach((a, index) => {
    for (const b of lines.slice(index + 1)) {
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (a.node !== b.node && x > 1 && y > 1) report("text overlap", a.element, `covers ${describe(b.element)}`);
    }
  });

  // Nothing in a header row may reach into the row's padding or out of its cell,
  // which the screen gutter check allows down to its 16px floor.
  for (const row of elements) {
    if (!row.closest(banner) || row.closest("[popover], dialog")) continue;
    const style = getComputedStyle(row);
    if (!/flex|grid/.test(style.display) || scrolls(row)) continue;
    const box = row.getBoundingClientRect();
    const start = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const end = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    for (const child of row.children) {
      const { position, marginLeft, marginRight } = getComputedStyle(child);
      if (position === "absolute" || position === "fixed" || !shown(child)) continue;
      const rect = child.getBoundingClientRect();
      const before = start - (rect.left - parseFloat(marginLeft));
      const after = rect.right + parseFloat(marginRight) - end;
      const spill = Math.max(before, after);
      if (spill > 0.5) report("header fit", child, `sticks ${Math.ceil(spill)}px out of its row`);
    }
  }

  const painted = elements
    .filter((element) => {
      const style = getComputedStyle(element);
      const fill = style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backgroundImage !== "none";
      const edge = parseFloat(style.borderLeftWidth) > 0 && parseFloat(style.borderRightWidth) > 0;
      const box = element.getBoundingClientRect();
      // Full-bleed bands are meant to touch the screen edge.
      return (fill || edge || element.matches("img, svg, video")) && box.width < width - 1;
    })
    .map((element) => {
      const { left, right } = element.getBoundingClientRect();
      return { element, left, right };
    });
  const text = lines.filter((line) => !line.framed);
  const boxes = painted.filter((box) => !framed(box, box.element.parentElement));
  for (const { element, left, right } of [...text, ...boxes]) {
    const space = Math.min(left, width - right);
    if (space >= -0.5 && space < gutter - 0.5) {
      report("screen gutter", element, `${Math.round(space)}px from the edge, needs ${gutter}`);
    }
  }

  const controls = elements.filter(
    (element) =>
      element.matches(
        "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [role=menuitem], [role=checkbox], [role=radio], [role=switch]",
      ) && !element.matches(":disabled") && !element.closest("[inert]"),
  );
  for (const control of controls) {
    const frame = cutBy(control.getBoundingClientRect(), control.parentElement);
    if (frame) report("overflow", control, `cut off by ${describe(frame)}`);
  }
  const owns = (targets, hit) => targets.some((own) => own.contains(hit));
  // Size: bisects to where the hit area ends on each side of the box center,
  // along both center lines, because rounded corners are not part of it. It
  // reads the whole stack, so a neighbor cannot take the shared edge pixel.
  // Chromium hit-tests a point as a one pixel square, so the run is one pixel
  // longer than the target.
  const largeEnough = (targets, x, y) =>
    [[1, 0], [0, 1]].every(([dx, dy]) => {
      const hits = (distance) =>
        document.elementsFromPoint(x + dx * distance, y + dy * distance).some((hit) => owns(targets, hit));
      const reach = (direction) => {
        let inside = 0;
        let outside = hitSize + 1;
        if (hits(direction * outside)) return outside;
        while (outside - inside > 1 / 64) {
          const middle = (inside + outside) / 2;
          if (hits(direction * middle)) inside = middle;
          else outside = middle;
        }
        return inside;
      };
      return hits(0) && reach(-1) + reach(1) >= hitSize + 1 - 0.25;
    });
  // Coverage: nothing lies on top of the area. One pixel in from each edge,
  // because a box on a half pixel loses its last row to snapping.
  const near = hitSize / 2 - 1;
  const points = [[0, 0], [-near, 0], [near, 0], [0, -near], [0, near]];
  const uncovered = (targets, x, y) =>
    points.every(([dx, dy]) => owns(targets, document.elementFromPoint(x + dx, y + dy)));
  for (const control of controls) {
    const inSentence =
      getComputedStyle(control).display === "inline" &&
      [...control.parentElement.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
    if (inSentence) continue;

    // A label is part of its field's hit area.
    const targets = [control, ...(control.labels ?? [])];
    const reachable = targets.some((target) => {
      target.scrollIntoView({ block: "center", behavior: "instant" });
      const box = target.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return largeEnough(targets, x, y) && uncovered(targets, x, y);
    });
    if (!reachable) {
      const box = control.getBoundingClientRect();
      report("hit area", control, `${Math.round(box.width)}x${Math.round(box.height)} box, not clickable across ${hitSize}x${hitSize}`);
    }
  }
  window.scrollTo({ top: 0, behavior: "instant" });

  return [...found.values()];
}

// Describes what the last Tab press reached, or null once focus has left the
// content, come round again or stepped outside `within`.
export function nextStop(within) {
  const { describe, visited } = globalThis.pageCheck;
  const element = document.activeElement;
  if (!element || element === document.body || visited.has(element)) return null;
  if (within && !element.closest(within)) return null;
  visited.add(element);

  // A hidden field often draws its focus ring on its label.
  const boxes = [element, ...(element.labels ?? [])].map((node) => node.getBoundingClientRect());
  return {
    element: describe(element),
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

// Runs with reduced motion requested, so nothing should move.
export function findMotion() {
  const { describe } = globalThis.pageCheck;
  const found = new Map();
  const report = (element, detail) => {
    const entry = { element: describe(element), detail };
    found.set(JSON.stringify(entry), entry);
  };

  if (getComputedStyle(document.documentElement).scrollBehavior === "smooth") {
    report(document.documentElement, "still scrolls smoothly");
  }
  for (const element of [document.body, ...document.body.querySelectorAll("*")]) {
    for (const pseudo of [null, "::before", "::after"]) {
      const style = getComputedStyle(element, pseudo);
      const suffix = pseudo ? ` (${pseudo})` : "";
      if (style.transitionDuration.split(",").some((value) => parseFloat(value) > 0)) {
        report(element, `still transitions${suffix}`);
      }
      if (style.animationName !== "none") report(element, `still animates${suffix}`);
    }
  }
  // Animations started from script have no computed animation name.
  for (const animation of document.getAnimations()) {
    if (animation.effect?.target) report(animation.effect.target, "still animates");
  }
  return [...found.values()];
}

export const focusedElement = () => document.activeElement;

export const hasElement = (id) => Boolean(document.getElementById(id));

// The popovers that a visible button on the page opens.
export function popoverIds() {
  const triggers = [...document.querySelectorAll("button[popovertarget]")].filter(
    (button) => button.checkVisibility() && !button.closest("[popover]"),
  );
  return [...new Set(triggers.map((button) => button.getAttribute("popovertarget")))];
}

// A real browser asks for /favicon.ico when a page names no icon.
export const iconUrl = () => document.querySelector("link[rel~=icon]")?.href ?? new URL("/favicon.ico", location.href).href;

export function collectLinks() {
  return [...document.querySelectorAll("a[href]")].map((link) => ({
    href: link.getAttribute("href"),
    url: link.href,
    text: link.textContent.trim().slice(0, 30),
  }));
}
