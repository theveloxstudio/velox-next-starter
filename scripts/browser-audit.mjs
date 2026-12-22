// Functions that run inside the page. Each is sent to the browser on its own,
// so it cannot use anything declared outside its own body.

export function auditLayout({ scope, gutter, hitSize }) {
  const root = document.querySelector(scope);
  const width = document.documentElement.clientWidth;
  const found = [];

  const name = (element) => {
    const id = element.id ? `#${element.id}` : "";
    const text = element.textContent.trim().replace(/\s+/g, " ").slice(0, 30);
    return `<${element.localName}${id}>${text ? ` "${text}"` : ""}`;
  };
  const report = (check, element, detail) => found.push({ check, element: name(element), detail });

  const shown = (element) => {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = element.getBoundingClientRect();
    // One pixel boxes are screen reader text; boxes above the page are parked skip links.
    return box.width > 1 && box.height > 1 && box.bottom + window.scrollY > 0;
  };

  // Content inside its own scroll or clip container may extend past the screen.
  const clipped = (element) => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      if (node === document.body || node === document.documentElement) return false;
      if (getComputedStyle(node).overflowX !== "visible") return true;
    }
    return false;
  };

  const elements = [root, ...root.querySelectorAll("*")].filter(
    (element) => !element.closest("svg *") && shown(element),
  );

  const past = elements.filter((element) => {
    const box = element.getBoundingClientRect();
    return (box.right > width + 0.5 || box.left < -0.5) && !clipped(element);
  });
  // Report the innermost offender, not every ancestor it stretches.
  for (const element of past) {
    if (past.some((other) => other !== element && element.contains(other))) continue;
    const box = element.getBoundingClientRect();
    report("overflow", element, `spans ${Math.round(box.left)} to ${Math.round(box.right)} of ${width}`);
  }
  if (document.documentElement.scrollWidth > width && past.length === 0) {
    report("overflow", document.body, `page scrolls to ${document.documentElement.scrollWidth}`);
  }

  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!node.data.trim() || element.closest("script, style, svg") || !shown(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const size = parseFloat(getComputedStyle(element).fontSize);
    for (const rect of range.getClientRects()) {
      // Trimmed to the font size, so tight leading does not count as a collision.
      const inset = Math.max(0, (rect.height - size) / 2);
      texts.push({ node, element, left: rect.left, right: rect.right, top: rect.top + inset, bottom: rect.bottom - inset });
    }
  }
  texts.forEach((a, index) => {
    for (const b of texts.slice(index + 1)) {
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (a.node !== b.node && x > 1 && y > 1) report("text overlap", a.element, `covers ${name(b.element)}`);
    }
  });

  const painted = elements.filter((element) => {
    const style = getComputedStyle(element);
    const fill = style.backgroundColor !== "rgba(0, 0, 0, 0)";
    const edge = parseFloat(style.borderLeftWidth) > 0 && parseFloat(style.borderRightWidth) > 0;
    const box = element.getBoundingClientRect();
    // Full-bleed bands are meant to touch the screen edge.
    return (fill || edge || element.matches("img, svg, video")) && box.width < width - 1;
  });
  for (const item of [...texts, ...painted.map((element) => ({ element, ...element.getBoundingClientRect().toJSON() }))]) {
    const space = Math.min(item.left, width - item.right);
    if (space >= -0.5 && space < gutter - 0.5 && !clipped(item.element)) {
      report("screen gutter", item.element, `${Math.round(space)}px from the edge, needs ${gutter}`);
    }
  }

  const controls = elements.filter((element) =>
    element.matches("a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]"),
  );
  for (const control of controls) {
    const inSentence =
      getComputedStyle(control).display === "inline" &&
      [...control.parentElement.childNodes].some((node) => node.nodeType === 3 && node.data.trim());
    if (inSentence) continue;

    control.scrollIntoView({ block: "center", behavior: "instant" });
    const box = control.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const reach = hitSize / 2 - 1;
    // Edge midpoints, because rounded corners are not part of a hit area.
    const points = [[0, 0], [-reach, 0], [reach, 0], [0, -reach], [0, reach]];
    const missed = points.some(([dx, dy]) => !control.contains(document.elementFromPoint(x + dx, y + dy)));
    if (missed) {
      report("hit area", control, `${Math.round(box.width)}x${Math.round(box.height)} box, not clickable across ${hitSize}x${hitSize}`);
    }
  }
  window.scrollTo({ top: 0, behavior: "instant" });

  return found;
}

export async function settle() {
  await document.fonts.ready;
  window.scrollTo({ top: 0, behavior: "instant" });
}

export const hasElement = (id) => Boolean(document.getElementById(id));

// Describes the focused element, or null when focus has left the page content.
export function inspectFocus() {
  const element = document.activeElement;
  if (!element || element === document.body) return null;
  const repeated = element.dataset.focusChecked === "true";
  element.dataset.focusChecked = "true";
  const style = getComputedStyle(element);
  const box = element.getBoundingClientRect();
  const ring =
    (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0 && style.outlineColor !== "rgba(0, 0, 0, 0)") ||
    style.boxShadow !== "none";
  const text = (element.textContent.trim() || element.ariaLabel || "").slice(0, 30);
  return {
    repeated,
    ring,
    onScreen: box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth,
    element: `<${element.localName}> "${text}"`,
  };
}

export function findMotion() {
  const found = [];
  for (const element of document.querySelectorAll("body *")) {
    for (const pseudo of [null, "::before", "::after"]) {
      const style = getComputedStyle(element, pseudo);
      const moves = style.transitionDuration.split(",").some((value) => parseFloat(value) > 0);
      if (moves || style.animationName !== "none") {
        found.push(`<${element.localName}>${pseudo ?? ""} still animates`);
      }
    }
  }
  return [...new Set(found)];
}

export function collectLinks() {
  return [...document.querySelectorAll("a[href]")].map((link) => ({
    href: link.getAttribute("href"),
    url: link.href,
    text: link.textContent.trim().slice(0, 30),
  }));
}
