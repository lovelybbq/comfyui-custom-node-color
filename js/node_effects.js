// js/node_effects.js
// Node effects (outline, tinted widgets, stripe) and readable text on colored nodes: drawn with CSS on the frontend's
// Nodes 2.0 markup, so they only show with Nodes 2.0 on. Each effect is saved in node.properties, so it travels
// with the workflow.
import { app } from "../../scripts/app.js";

// Parts of a Nodes 2.0 node (the same test ids from frontend 1.60 to current main)
const FRAME = '[data-testid="node-inner-wrapper"]';
const BODY = '[data-testid^="node-body-"]';
/** The box-shadows Tailwind puts together (rings, shadows), kept when an effect adds its own */
const TW_SHADOWS = "var(--tw-inset-shadow, 0 0 #0000), var(--tw-inset-ring-shadow, 0 0 #0000), var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow, 0 0 #0000)";
// Widget fields (dropdowns, text, numbers): bg-input on 1.60-1.61 (1.60 combos only have the not-disabled: variant),
// the component-node-widget token on newer frontends
const FIELD = ':is(.bg-input, [class~="not-disabled:bg-input"], .bg-component-node-widget-background)';

/** Tone: the effect's color, lighter or darker than the automatic one (the middle step) */
const TONE = { label: "Tone", values: [-2, -1, 0, 1, 2], default: 0, centered: true, format: (v) => v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "Auto" };

/**
 * Every effect, in Effects menu order. An effect without settings is just on or off (stored as true); one with
 * settings stores their values, which the menu shows while the effect is on: a slider with fixed steps (values)
 * or an on/off row (type "toggle"). A slider can show its values its own way (format) and fill from its middle (centered).
 * css(node) is the rule for a node element that has the effect, using what the renderer sets on it:
 * --cp-a (outline), --cp-s (stripe), --cp-f / --cp-fh (widget fill / hovered), --cp-r (corners; --cp-rbl the bottom left one), --cp-wl (widget line),
 * --cp-b-* / --cp-f-* (accent, toggle track and knob that read on the body / on a tinted field),
 * --cp-<effect>-<setting> (slider values) and data-cp-<effect>-<setting> (toggles that are on).
 */
export const EFFECTS = {
    outline: {
        label: "Outline",
        property: "lovely_outline",
        settings: {
            width: { label: "Width", values: [1, 2, 3, 4], unit: "px", default: 1 },
            tone: TONE,
            widgets: { label: "Widgets", type: "toggle", default: true },
        },
        // Widget lines: a layer over the outermost field, so nothing moves and the line stays on top of everything
        // in it (file pickers are fields in fields: list + folder button, whose divider takes the line's color)
        css: (node) => `${node} {
            border-radius: var(--cp-r, 0);
            box-shadow: 0 0 0 calc(var(--cp-outline-width, 1) * 1px) color-mix(in srgb, var(--cp-a) 60%, transparent) !important;
        }
        /* While the selection ring shows (3px wide, right at the node's edge) the outline stays under it: a wider one
           would peek out around the ring */
        ${node}:has(> .border-3[class*="-inset-0.75"]:not(.hidden)) {
            box-shadow: 0 0 0 calc(min(var(--cp-outline-width, 1), 3) * 1px) color-mix(in srgb, var(--cp-a) 60%, transparent) !important;
        }
        ${node}[data-cp-outline-widgets] ${BODY} ${FIELD}:not(${FIELD} *) { position: relative; --node-border: var(--cp-wl); }
        ${node}[data-cp-outline-widgets] ${BODY} ${FIELD}:not(${FIELD} *)::after {
            content: ""; position: absolute; inset: 0; border: 1px solid var(--cp-wl); border-radius: inherit; pointer-events: none;
        }
        /* The divider ends half a pixel inside the line at both ends. Run to the field's edge, it shares the line's
           blurred outer edge and doubles it into a bump. Clipped, as a clip isn't rounded to whole pixels like top/bottom. */
        ${node}[data-cp-outline-widgets] ${BODY} ${FIELD} ${FIELD}[class~="border-l"] { position: relative; border-left-color: transparent; }
        ${node}[data-cp-outline-widgets] ${BODY} ${FIELD} ${FIELD}[class~="border-l"]::before {
            content: ""; position: absolute; left: -1px; top: 0; bottom: 0; width: 1px; background: var(--cp-wl);
            clip-path: inset(0.5px 0); pointer-events: none;
        }`,
    },
    tint: {
        label: "Tinted widgets",
        property: "lovely_tint",
        // Widgets fill with --input (hover: --muted); newer frontends also read the component-node-widget variables.
        // A dropdown's value and arrows light up with --accent on hover: the hovered fill too, not the theme's grey.
        // Accents (--primary: number sliders, the seed's random button) and toggles take the node color, light or
        // dark, whichever reads on what they sit on: the body, or a tinted field.
        css: (node) => `${node} ${BODY} {
            --input: var(--cp-f); --muted: var(--cp-fh); --accent: var(--cp-fh);
            --component-node-widget-background: var(--cp-f); --component-node-widget-background-hovered: var(--cp-fh);
            --cp-acc: var(--cp-b-acc); --cp-trk: var(--cp-b-trk); --cp-knb: var(--cp-b-knb); --primary: var(--cp-acc);
        }
        ${node} ${BODY} ${FIELD} { --cp-acc: var(--cp-f-acc); --cp-trk: var(--cp-f-trk); --cp-knb: var(--cp-f-knb); --primary: var(--cp-acc); }
        ${node} ${BODY} [role="switch"] > span { background-color: var(--cp-trk); }
        ${node} ${BODY} [role="switch"][data-state="checked"] > span { background-color: var(--cp-acc); }
        ${node} ${BODY} [role="switch"] > span > span { background-color: var(--cp-knb); }
        /* Text fields on frontend 1.60 draw the focus ring on a wrapper (8px corners) around the fill (6px corners),
           so the tinted fill's corners poke out of the ring: give the fill the wrapper's corners */
        ${node} ${BODY} [class*="focus-within:ring"] > .bg-input { border-radius: inherit; }`,
    },
    stripe: {
        label: "Stripe",
        property: "lovely_stripe",
        settings: {
            width: { label: "Width", values: [2, 3, 4, 6], unit: "px", default: 3 },
            tone: TONE,
        },
        // A line down the node's left edge, footer (Enter subgraph, Show advanced inputs) included, in the node color
        // (see measure; Tone moves it). Drawn as part of each part's own background (frame = header, body, footer),
        // an inset shadow that bends with its corners: the slots, text and the bypass veil all stay on top of it.
        // The frame also takes the frontend's rings (error, missing, drop target) as box-shadows, so they're kept.
        css: (node) => `${node} :is(${FRAME}, ${FRAME} > ${BODY}, ${FRAME} + .bg-node-header, ${FRAME} + * > .bg-node-header:first-child) {
            box-shadow: inset calc(var(--cp-stripe-width, 3) * 1px) 0 0 0 var(--cp-s), ${TW_SHADOWS};
        }
        /* A footer tucks under the node's rounded bottom and has its own line: the body's line runs straight down
           into it (a straight band, cut by the corner) instead of bending round the corner above the footer's */
        ${node} ${FRAME}:has(+ .bg-node-header, + * > .bg-node-header) > ${BODY} {
            box-shadow: ${TW_SHADOWS};
            background-image: linear-gradient(to right, var(--cp-s) calc(var(--cp-stripe-width, 3) * 1px), transparent 0);
        }
        /* Where the corner's rounded edge crosses the line, the layers' smoothed edges leave a faint arc: a straight
           piece of line covers it, as tall as the corner (slots sit higher). Bypassed, it gets the node's veil too. */
        ${node} ${FRAME}:has(+ .bg-node-header, + * > .bg-node-header) { position: relative; }
        ${node} ${FRAME}:has(+ .bg-node-header, + * > .bg-node-header)::after {
            content: ""; position: absolute; left: 0; bottom: 0; pointer-events: none;
            width: calc(var(--cp-stripe-width, 3) * 1px); height: var(--cp-rbl, 0px); background-color: var(--cp-s);
        }
        ${node} ${FRAME}[class*="bg-bypass"]:has(+ .bg-node-header, + * > .bg-node-header)::after {
            background-image: linear-gradient(color-mix(in oklab, var(--color-bypass) 60%, transparent) 0 0);
        }
        /* Positioning the frame for that piece also shrinks the bypass veil (the frame's ::before, which otherwise
           spans the whole node) to the frame, and the footer lost its purple: stretch the veil back down over it */
        ${node} ${FRAME}[class*="bg-bypass"]:has(+ .bg-node-header, + * > .bg-node-header)::before {
            bottom: calc(-1 * var(--cp-fo, 0px));
        }`,
    },
};

/**
 * Readable text, on every colored node (not an effect): where the theme's text colors don't read on the node's
 * header, body or tinted fields, that part gets its own, from its own color pushed to white or black.
 * --foreground: values; --node-foreground: title, labels, slot names; --muted-foreground: icons, hints.
 * The --cp-n-* copies keep the theme's colors for the parts that don't need new ones.
 */
const INK_ROLES = { fg: "--foreground", nfg: "--node-foreground", mfg: "--muted-foreground" };
const inkRule = (scope, part) => `${scope} { ${Object.entries(INK_ROLES).map(([role, v]) => `${v}: var(--cp-${part}-${role});`).join(" ")} }`;
/* Fields in fields (file pickers): the list and the folder button round their outer ends at 8px inside a 6px
   field, which shows once widgets are tinted or lined: round them like the field around them */
const NESTED_CSS = `
    .lg-node:is([data-cp-outline-widgets], [data-cp-tint]) ${BODY} ${FIELD} > ${FIELD}[class*="rounded-l-"] { border-top-left-radius: inherit; border-bottom-left-radius: inherit; }
    .lg-node:is([data-cp-outline-widgets], [data-cp-tint]) ${BODY} ${FIELD} > ${FIELD}[class*="rounded-r-"] { border-top-right-radius: inherit; border-bottom-right-radius: inherit; }`;
/* Selection ring of Card nodes: the frontend rounds it as if it sat 7px out (11px with an error), but it sits 3px
   out (7px) like the other shapes' ring, so its corners don't follow the node's. Round it like theirs: the node's
   own corner (--node-radius; older frontends use rounded-xl) plus how far out the ring sits. */
const RING_RADIUS = "var(--node-radius, var(--radius-xl, 12px))";
const RING_CSS = [["0.75", 3], ["1.75", 7]].map(([inset, px]) => `
    .lg-node > [class*="rounded-tl-"][class*="-inset-${inset}"] {
        border-top-left-radius: calc(${RING_RADIUS} + ${px}px); border-bottom-right-radius: calc(${RING_RADIUS} + ${px}px);
    }`).join("");
const INK_CSS = `
    .lg-node[data-cp-ink] { ${Object.entries(INK_ROLES).map(([role, v]) => `--cp-n-${role}: var(${v});`).join(" ")} }
    /* The title, slot names and footer buttons inherit the node element's color, worked out before these variables
       change: work it out again. Footer buttons (Show advanced inputs, Enter subgraph) sit outside the frame on the header color. */
    .lg-node[data-cp-ink] :is(${FRAME}, .bg-node-header), .lg-node[data-cp-ink] ${BODY} { color: var(--node-foreground); }
    ${inkRule(`.lg-node[data-cp-ink~="h"] :is(${FRAME}, .bg-node-header)`, "h")}
    ${inkRule(`.lg-node[data-cp-ink] ${BODY}`, "n")}
    ${inkRule(`.lg-node[data-cp-ink~="b"] ${BODY}`, "b")}
    ${inkRule(`.lg-node[data-cp-ink] ${BODY} ${FIELD}`, "n")}
    ${inkRule(`.lg-node[data-cp-ink~="f"] ${BODY} ${FIELD}`, "f")}`;

export const EFFECT_NAMES = Object.keys(EFFECTS);

const attrOf = (name) => `data-cp-${name}`;
/** The step of a setting nearest to v */
const nearestStep = (values, v) => values.reduce((best, x) => Math.abs(x - v) < Math.abs(best - v) ? x : best, values[0]);

/** An effect's value when it is turned on with nothing remembered */
export function defaultEffectValue(name) {
    const settings = EFFECTS[name]?.settings;
    return settings ? Object.fromEntries(Object.entries(settings).map(([key, s]) => [key, s.default])) : true;
}

/** null (off), true (on, no settings) or the effect's settings snapped to their steps; true on an effect with settings means its defaults */
export function normalizeEffectValue(name, value) {
    const def = EFFECTS[name];
    if (!def || value == null || value === false) return null;
    if (!def.settings) return true;
    return Object.fromEntries(Object.entries(def.settings).map(([key, s]) => {
        if (s.type === "toggle") return [key, typeof value?.[key] === "boolean" ? value[key] : s.default];
        const v = Number(value?.[key]);
        return [key, Number.isFinite(v) ? nearestStep(s.values, v) : s.default];
    }));
}

/** The effect on a node, normalized (see normalizeEffectValue) */
export const getEffect = (node, name) => normalizeEffectValue(name, node?.properties?.[EFFECTS[name]?.property]);

export const sameEffectValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Sets an effect on a node; a null or false value turns it off */
export function setEffect(node, name, value) {
    const def = EFFECTS[name];
    if (!node || !def) return;
    value = normalizeEffectValue(name, value);
    if (value) {
        node.properties ??= {};
        node.properties[def.property] = value === true ? true : { ...value };
    } else if (node.properties) {
        delete node.properties[def.property];
    }
    scheduleRefresh();
}

// Many setEffect calls in a row (restoring a selection, a preset, a slider drag) share one scan, still before the next paint
let refreshQueued = false;
function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(() => {
        refreshQueued = false;
        renderer.refresh();
    });
}

/** Re-reads every node's colors (after the picker recolors nodes, which may need readable text now) */
export const refreshNodeEffects = () => renderer.refresh();

/** Effects need Nodes 2.0 (the classic renderer draws nodes on a canvas, which CSS can't reach) */
export function effectsSupported() {
    const setting = app.extensionManager?.setting?.get?.("Comfy.VueNodes.Enabled");
    return setting ?? !!document.querySelector(".lg-node[data-node-id]");
}

const WITH_EFFECT = [...EFFECT_NAMES.map(attrOf), "data-cp-ink"].map(attr => `.lg-node[${attr}]`).join(", ");
const settingVar = (name, key) => `--cp-${name}-${key}`;
const settingAttr = (name, key) => `data-cp-${name}-${key}`;
const settingsOf = (name) => Object.entries(EFFECTS[name].settings ?? {});
const SETTING_VARS = EFFECT_NAMES.flatMap(name => settingsOf(name).filter(([, s]) => s.type !== "toggle").map(([key]) => settingVar(name, key)));
const SETTING_ATTRS = EFFECT_NAMES.flatMap(name => settingsOf(name).filter(([, s]) => s.type === "toggle").map(([key]) => settingAttr(name, key)));
const MEASURED_VARS = ["--cp-a", "--cp-s", "--cp-f", "--cp-fh", "--cp-r", "--cp-rbl", "--cp-fo", "--cp-wl",
    ...["b", "f"].flatMap(part => ["acc", "trk", "knb"].map(k => `--cp-${part}-${k}`)),
    ...["h", "b", "f"].flatMap(part => Object.keys(INK_ROLES).map(role => `--cp-${part}-${role}`))];

if (!document.getElementById("lovely-node-effects-styles")) {
    const style = document.createElement("style");
    style.id = "lovely-node-effects-styles";
    style.textContent = INK_CSS + NESTED_CSS + RING_CSS + "\n" + EFFECT_NAMES.map(name => EFFECTS[name].css(`.lg-node[${attrOf(name)}]`)).join("\n");
    document.head.appendChild(style);
}

// ----------------------------------------------------------------------------
// Colors
// ----------------------------------------------------------------------------

let colorCtx = null;
/** Any CSS color (rgb, oklab, color-mix results...) -> [r, g, b, alpha 0..1] */
function toRgba(cssColor) {
    colorCtx ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    colorCtx.clearRect(0, 0, 1, 1);
    colorCtx.fillStyle = "#000";
    colorCtx.fillStyle = cssColor;
    colorCtx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = colorCtx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
}
const toRgb = (cssColor) => toRgba(cssColor).slice(0, 3);

const css = ([r, g, b]) => `rgb(${r} ${g} ${b})`;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const WHITE = [255, 255, 255], BLACK = [0, 0, 0];

/** WCAG relative luminance and contrast ratio (1 to 21) */
function luminance(rgb) {
    const [r, g, b] = rgb.map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

/**
 * The node color with a new lightness; colored ones get more saturated, grey ones stay neutral. A faint tint
 * (almost white, almost black, almost grey) has a high HSL saturation but hardly any color, so the color it
 * gets is capped at 2.5x its own: an almost white node gets a warm grey, not gold.
 */
function shade([r, g, b], lightness) {
    [r, g, b] = [r, g, b].map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0;
    const l0 = (max + min) / 2;
    if (d) {
        s = d / (1 - Math.abs(2 * l0 - 1));
        h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h /= 6;
    }
    if (s > 0.06) s = Math.min(1, Math.max(s, 0.45) * 1.15);
    const l = lightness(l0);
    const room = 1 - Math.abs(2 * l - 1); // chroma (max - min) = s * room
    if (room > 0) s = Math.min(s, (d * 2.5) / room);
    const f = (n) => {
        const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
        return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
    };
    return [f(0), f(8), f(4)];
}
/** A lighter, livelier version of the node color, so the outline shows on a dark canvas */
const lightAccent = (rgb) => shade(rgb, l => Math.min(0.72, Math.max(l, 0.62)));
/** A deep version of it, for accents on light nodes */
const darkAccent = (rgb) => shade(rgb, () => 0.3);
/** The color with its lightness moved by 10% per step, hue and saturation kept (the Tone setting) */
function tone(rgb, steps) {
    if (!steps) return rgb;
    let [r, g, b] = rgb.map(v => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l0 = (max + min) / 2;
    let h = 0, s = 0;
    if (d) {
        s = d / (1 - Math.abs(2 * l0 - 1));
        h = (max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
    }
    const l = Math.min(0.96, Math.max(0.04, l0 + steps * 0.1));
    const a = s * Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h * 12) % 12; return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); };
    return [f(0), f(8), f(4)];
}
/** A color pushed from start toward end (white or black) until it reaches the contrast on a surface, else end */
function push(start, end, surface, target) {
    for (let t = 0; t <= 1; t += 0.05) {
        const c = mix(start, end, t);
        if (contrast(c, surface) >= target) return c;
    }
    return end;
}
/**
 * The node color (livelier, see shade) made lighter (end white) or deeper (end black), 1% lightness at a time,
 * until it reaches the contrast on a surface. Unlike push it doesn't fade toward white or black; like shade it
 * keeps a faint tint faint: an almost white node gets a warm grey, not orange.
 */
function pushLightness(rgb, end, surface, target) {
    for (let k = 0; k <= 100; k++) {
        const c = shade(rgb, l => Math.min(1, Math.max(0, l + (end === WHITE ? k : -k) / 100)));
        if (contrast(c, surface) >= target) return c;
    }
    return end;
}

/**
 * Widget fill: the header color. When the header is the body color (darker header off), the widgets would
 * vanish into the body, so they get a darker shade of it instead.
 */
function widgetFill(header, body) {
    const same = header.every((v, i) => Math.abs(v - body[i]) < 16);
    return same ? body.map(v => Math.round(v * 0.7)) : header;
}

/**
 * One direction for the whole node: light text and controls, or dark ones, whichever reads better on its
 * darkest-for-that-choice part (header, body, tinted fields). Deciding per part made a black body label sit
 * under a white title, or a dark toggle next to white text.
 */
function nodeDirection(parts) {
    const worst = (end) => Math.min(...parts.map(c => contrast(end, c)));
    return worst(BLACK) > worst(WHITE) ? BLACK : WHITE;
}

/** Text colors for a part, from its own color toward the node's direction: values, labels, hints */
const inksToward = (surface, end) => ({ fg: push(surface, end, surface, 12), nfg: push(surface, end, surface, 6), mfg: push(surface, end, surface, 4.2) });
const themeReads = (surface, theme) => contrast(theme.fg, surface) >= 4.5 && contrast(theme.nfg, surface) >= 4.5 && contrast(theme.mfg, surface) >= 3;

/** Accent on a surface in the node's direction: the light or deep node color, pushed until it reaches 3:1 (what controls need; text needs 4.5:1) */
const accentToward = (surface, node, end, target = 3) => push(end === WHITE ? lightAccent(node) : darkAccent(node), end, surface, target);

const hex6 = (c) => {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(c ?? "").trim());
    if (!m) return c ? String(c).toLowerCase() : null;
    const h = m[1].toLowerCase();
    return "#" + (h.length === 3 ? [...h].map(x => x + x).join("") : h);
};
/** A color that isn't one of the frontend's own node colors (Colors menu; API nodes start with its yellow) */
function hasOwnColor(node) {
    if (!node.color && !node.bgcolor) return false;
    const palette = Object.values(globalThis.LGraphCanvas?.node_colors ?? app.canvas?.constructor?.node_colors ?? {});
    const [color, bgcolor] = [hex6(node.color), hex6(node.bgcolor)];
    return !palette.some(p => hex6(p.color) === color && hex6(p.bgcolor) === bgcolor);
}

// ----------------------------------------------------------------------------
// Renderer: keeps every Nodes 2.0 node element in step with its node's effects
// ----------------------------------------------------------------------------

function createRenderer() {
    const tracked = new Map(); // element -> { observer, frame, dirty, key }
    let rootObserver = null;

    const nodeElement = (id) => document.querySelector(`.lg-node[data-node-id="${CSS.escape(String(id))}"]`);

    function clear(el) {
        tracked.get(el)?.observer.disconnect();
        tracked.delete(el);
        [...EFFECT_NAMES.map(attrOf), ...SETTING_ATTRS, "data-cp-ink"].forEach(name => el.removeAttribute(name));
        [...MEASURED_VARS, ...SETTING_VARS].forEach(name => el.style.removeProperty(name));
    }

    const setVar = (el, name, rgb) => rgb ? el.style.setProperty(name, typeof rgb === "string" ? rgb : css(rgb)) : el.style.removeProperty(name);

    /**
     * Reads the colors and corners the frontend gives the node (the frame's background is the header color) and
     * works out the colors the effects and readable text use
     */
    function measure(el, values) {
        const frame = el.querySelector(FRAME);
        if (!frame) return;
        const fs = getComputedStyle(frame);
        const bodyEl = frame.querySelector(BODY);
        // States the frontend shows with a layer over the frame (bypass: its purple at 60%) change how the node
        // looks, but not its colors: mix the layer in, so the widgets follow along
        const layer = getComputedStyle(frame, "::before");
        const [lr, lg, lb, la] = layer.content !== "none" ? toRgba(layer.backgroundColor) : [0, 0, 0, 0];
        const seen = (rgb) => la ? mix(rgb, [lr, lg, lb], la) : rgb;
        // What the node shows (header, body)...
        const header = seen(toRgb(fs.backgroundColor));
        const body = bodyEl ? seen(toRgb(getComputedStyle(bodyEl).backgroundColor)) : header;
        const fill = widgetFill(header, body);
        const tinted = !!values.tint;
        // Fields keep the theme's color unless tinted
        const fieldEl = bodyEl?.querySelector(FIELD);
        const field = tinted ? fill : fieldEl ? toRgb(getComputedStyle(fieldEl).backgroundColor) : fill;

        setVar(el, "--cp-a", tone(lightAccent(body), values.outline?.tone));
        setVar(el, "--cp-f", fill);
        setVar(el, "--cp-fh", `color-mix(in srgb, ${css(fill)} 88%, white)`);
        el.style.setProperty("--cp-r", `${fs.borderTopLeftRadius} ${fs.borderTopRightRadius} ${fs.borderBottomRightRadius} ${fs.borderBottomLeftRadius}`);
        el.style.setProperty("--cp-rbl", fs.borderBottomLeftRadius);
        // How far a footer reaches below the frame (layout px, so canvas zoom doesn't matter): see the stripe's veil
        const holder = frame.parentElement;
        el.style.setProperty("--cp-fo", `${holder ? Math.max(0, holder.offsetHeight - frame.offsetTop - frame.offsetHeight) : 0}px`);

        // One direction for the node's text, accents and toggles (see nodeDirection)
        const root = getComputedStyle(document.documentElement);
        const themeInk = Object.fromEntries(Object.entries(INK_ROLES).map(([role, v]) => [role, toRgb(root.getPropertyValue(v).trim() || "#fff")]));
        const themeEnd = luminance(themeInk.fg) > 0.4 ? WHITE : BLACK; // the theme's own text is light (dark theme) or dark
        const parts = { h: header, b: body, ...(tinted ? { f: fill } : {}) };
        const end = nodeDirection(Object.values(parts));
        const againstTheme = end !== themeEnd;

        // Stripe: the node color itself, more saturated, just lighter or deeper (the way the node's text goes) than
        // needed to stand out on the body (2:1). Pushing it to 3:1 like the accents made pastel stripes.
        setVar(el, "--cp-s", values.stripe ? tone(pushLightness(body, end, body, 2), values.stripe.tone) : null);

        // Widget lines go the way the text on the fields goes (the node's direction on tinted fields, the theme's
        // on the others): the light node color with light text, the deep one with dark text, so lines and text
        // turn dark at the same color. Solid (already mixed with the field), so where a divider meets the line
        // nothing shows through twice.
        const fieldEnd = tinted ? end : themeEnd;
        const lineAccent = fieldEnd === WHITE ? lightAccent(body) : darkAccent(body);
        setVar(el, "--cp-wl", push(mix(field, lineAccent, 0.6), fieldEnd, field, 1.6));

        // Accents and toggles, on the body and on tinted fields (newer frontends put the whole toggle row in one)
        const toggles = (surface, offTrack, dir) => dir === BLACK
            ? { acc: accentToward(surface, body, BLACK), trk: mix(surface, BLACK, 0.45), knb: mix(surface, WHITE, 0.9) }
            : { acc: accentToward(surface, body, WHITE), trk: offTrack, knb: themeEnd === WHITE ? "var(--background)" : mix(surface, BLACK, 0.8) };
        const onBody = toggles(body, `color-mix(in srgb, ${css(fill)} 88%, white)`, end);
        const onField = toggles(fill, mix(fill, WHITE, 0.22), end);
        for (const [part, t] of [["b", onBody], ["f", onField]]) Object.entries(t).forEach(([k, v]) => setVar(el, `--cp-${part}-${k}`, v));

        // Readable text: against the theme, every part switches; with it, only the parts where the theme's colors don't read
        const fixed = [];
        for (const part of ["h", "b", "f"]) {
            const surface = parts[part];
            const inks = surface && (againstTheme || !themeReads(surface, themeInk)) ? inksToward(surface, end) : null;
            if (inks) fixed.push(part);
            Object.keys(INK_ROLES).forEach(role => setVar(el, `--cp-${part}-${role}`, inks?.[role]));
        }
        if (fixed.length) el.setAttribute("data-cp-ink", fixed.join(" "));
        else el.removeAttribute("data-cp-ink");
    }

    function apply(el, values) {
        EFFECT_NAMES.forEach(name => {
            el.toggleAttribute(attrOf(name), !!values[name]);
            settingsOf(name).forEach(([key, setting]) => {
                const v = values[name]?.[key];
                if (setting.type === "toggle") el.toggleAttribute(settingAttr(name, key), v === true);
                else if (v == null) el.style.removeProperty(settingVar(name, key));
                else if (el.style.getPropertyValue(settingVar(name, key)) !== String(v)) el.style.setProperty(settingVar(name, key), String(v));
            });
        });
        let entry = tracked.get(el);
        if (!entry) {
            // Recolor when the frontend changes the node's colors, shape or collapsed state
            entry = { dirty: true, frame: null, observer: new MutationObserver(() => { entry.dirty = true; scan(); }) };
            tracked.set(el, entry);
        }
        // Watch the frame the node has now: it may not exist yet at first, or the frontend may swap it
        const frame = el.querySelector(FRAME);
        if (entry.frame !== frame) {
            entry.observer.disconnect();
            if (frame) entry.observer.observe(frame, { attributes: true, attributeFilter: ["style", "class"], childList: true });
            entry.frame = frame;
            entry.dirty = true;
        }
        // Tinting changes which colors the fields need, Stripe needs its color, Tone moves the outline's and stripe's: remeasure
        const key = JSON.stringify([!!values.tint, !!values.stripe, values.stripe?.tone, values.outline?.tone]);
        if (entry.dirty || entry.key !== key) {
            entry.dirty = false;
            entry.key = key;
            measure(el, values);
        }
    }

    let scanning = false;
    function scan() {
        if (scanning) return;
        scanning = true;
        try {
            const graph = app.canvas?.graph;
            const live = new Set();
            for (const node of graph?.nodes ?? graph?._nodes ?? []) {
                const values = Object.fromEntries(EFFECT_NAMES.map(name => [name, getEffect(node, name)]));
                // Nodes with a color of their own are tracked for readable text even without effects; the frontend's
                // palette colors (also what API nodes come with) keep the frontend's look
                if (!EFFECT_NAMES.some(name => values[name]) && !hasOwnColor(node)) continue;
                const el = nodeElement(node.id);
                if (!el) continue;
                apply(el, values);
                live.add(el);
            }
            for (const el of tracked.keys()) if (!live.has(el)) clear(el);
            for (const el of document.querySelectorAll(WITH_EFFECT)) if (!live.has(el)) clear(el);
        } finally {
            scanning = false;
        }
    }

    function start() {
        if (rootObserver) return;
        // Node elements come and go (workflow loads, undo, entering a subgraph, toggling Nodes 2.0).
        // Mutation callbacks run before the next paint, so a node never shows a frame without its effects.
        rootObserver = new MutationObserver((records) => {
            if (records.some(r => r.addedNodes.length)) scan();
        });
        rootObserver.observe(document.querySelector(".graph-canvas-container") ?? document.body, { childList: true, subtree: true });
        scan();
    }

    return { start, refresh: scan };
}

// One renderer per page, even if this file ends up imported under two URLs
const firstCopy = !window.__lovelyNodeEffects;
const renderer = (window.__lovelyNodeEffects ??= createRenderer());

if (firstCopy) {
    app.registerExtension({
        name: "Comfy.LovelyBBQ.NodeEffects",
        setup() {
            renderer.start();
        },
        afterConfigureGraph() {
            renderer.refresh();
        },
    });
}
