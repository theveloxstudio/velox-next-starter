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

  // Ancestors that scroll or cut off their content on purpose. The page itself
  // and floating panels do not count: content that leaves them is a defect.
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
  const leavesScreen = (box) => box.right > width + 0.5 || box.left < -0.5;
  const span = (box) => `spans ${Math.round(box.left)} to ${Math.round(box.right)} of ${width}`;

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
      // Trimmed to the font size, so tight leading does not count as a collision.
      const inset = Math.max(0, (rect.height - size) / 2);
      const line = {
        node,
        element,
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
  const text = lines.filter((line) => clippers(line.element).length === 0);
  const boxes = painted.filter((box) => !clipped(box.element));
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
  // One pixel in from each edge: a box on a half pixel loses its last row to snapping.
  const reach = hitSize / 2 - 1;
  // Edge midpoints, because rounded corners are not part of a hit area.
  const points = [[0, 0], [-reach, 0], [reach, 0], [0, -reach], [0, reach]];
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
      return points.every(([dx, dy]) => {
        const hit = document.elementFromPoint(box.left + box.width / 2 + dx, box.top + box.height / 2 + dy);
        return targets.some((own) => own.contains(hit));
      });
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

export function collectLinks() {
  return [...document.querySelectorAll("a[href]")].map((link) => ({
    href: link.getAttribute("href"),
    url: link.href,
    text: link.textContent.trim().slice(0, 30),
  }));
}
