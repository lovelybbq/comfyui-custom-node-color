// js/lovely_color_picker.js

// ============================================================================
// SHARED UTILS & STYLES
// ============================================================================

// Layout constants (used by the styles below)
const CONTENT_WIDTH = 232; // 6 x 32px columns + 5 x 8px gutters
const FAV_ROW = 8;         // swatches that fit in one row (8 x 22px + 7 x 8px = 232px)
const FAV_POPOVER_INSET = 8; // overlay border (1px) + padding (7px): its swatches land exactly on the row's
const FAV_FIRST_ROW = FAV_POPOVER_INSET * 2 + 22; // the overlay's first row: a window onto the real inline row
const FAV_RING = 4;        // room for a swatch's hover/active ring (2px gap + 1.5px line, rounded up)
const FAV_ANIM_MS = 150;   // unfold and fold take the same time
const PANEL_MARGIN = 8;    // the picker can be dragged anywhere in the window, but keeps this distance from its edges
const DRAG_THRESHOLD = 3;  // px the pointer must travel before a press on the panel turns into a drag
const MENU_GAP = 8;        // the Effects menu opens this far beside the panel

// Where the picker was last dragged to, so it reopens there (until the page reloads). null = centered.
let lastPanelPosition = null;

// Inject styles once
if (!document.getElementById('lovely-picker-styles')) {
    const cssStyle = document.createElement('style');
    cssStyle.id = 'lovely-picker-styles';
    cssStyle.innerHTML = `
        /* Uses the frontend's own design tokens, so the picker follows the active theme (dark or light).
           The fallbacks keep it looking right on older frontends that don't define them. */
        .cp-panel {
            --cp-surface: var(--interface-panel-surface, var(--comfy-menu-bg, #171718));
            --cp-fg: var(--base-foreground, var(--fg-color, #ffffff));
            --cp-muted: var(--muted-foreground, var(--descrip-text, #8a8a8a));
            --cp-stroke: var(--interface-stroke, var(--border-color, #494a50));
            --cp-field: var(--secondary-background, var(--comfy-input-bg, #262729));
            --cp-hover: var(--secondary-background-hover, #313235);
            --cp-selected: var(--interface-panel-selected-surface, #3c3d42);
            --cp-primary: var(--primary-background, #0b8ce9);
            --cp-destructive: var(--destructive, #b33a3a);
            position: fixed; top: 0; left: 0; /* placed in whole pixels by placePanel(), so text never lands on half pixels */
            /* 6 columns of 32px with 8px gutters = 232px of content; every row snaps to these columns */
            width: 266px; padding: 16px; box-sizing: border-box;
            display: flex; flex-direction: column; gap: 12px;
            background: var(--cp-surface); color: var(--cp-fg);
            border: 1px solid var(--cp-stroke); border-radius: var(--radius-2xl, 16px);
            box-shadow: var(--interface-floating-panel-shadow, 0 2px 16px 0 rgb(0 0 0 / 0.4));
            font-family: var(--font-inter, "Inter"), Arial, sans-serif; font-size: 14px; line-height: 20px;
            font-variant-numeric: tabular-nums;
            user-select: none; z-index: 10000;
        }
        .cp-panel *, .cp-panel *::before, .cp-panel *::after { box-sizing: border-box; }
        /* Nodes 2.0: node footers (e.g. "Enter subgraph") are buttons with a color fade, while the header and body
           switch instantly, so the footer lags behind the live preview. No fades in nodes while the picker is open. */
        body.cp-picker-open [data-node-id] button { transition: none !important; }
        .cp-header { display: flex; align-items: center; height: 20px; font-size: 14px; font-weight: 600; }
        /* What is being colored: a dot in the picked color and the node or group name, in body text so it reads
           as context next to the controls rather than as a heading */
        .cp-title { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; }
        .cp-title-dot {
            flex: none; width: 12px; height: 12px; border-radius: 50%;
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cp-fg) 15%, transparent);
        }
        .cp-title-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        /* A 32px button on the 20px title line: it reaches 6px into the padding above and the gap below, so the
           row stays as tall as the text and its icon lines up with the Effects icon in the last column */
        .cp-header .cp-icon-btn { margin: -6px 0; }
        /* The panel moves only by this grip in the middle of the top padding: 48 x 16px over the 264px inside the
           border, three 3px dots 3px apart (15px), 6px from the top and 16px in, so they sit on whole pixels */
        .cp-grip {
            position: absolute; top: 0; left: 108px; width: 48px; height: 16px; padding: 6px 0 0 16px;
            display: flex; justify-content: flex-start; align-items: flex-start;
            color: var(--cp-muted); cursor: grab; touch-action: none;
        }
        .cp-grip svg { width: 15px; height: 3px; display: block; }
        .cp-grip:hover { color: var(--cp-fg); }
        .cp-panel.dragging, .cp-panel.dragging * { cursor: grabbing !important; }

        .cp-canvas-wrap { position: relative; width: 100%; touch-action: none; }
        .cp-canvas-wrap canvas { border-radius: var(--radius-lg, 8px); }
        .cp-canvas-wrap.hue canvas { border-radius: 999px; }
        .cp-cursor { position: absolute; pointer-events: none; transform: translate(-50%, -50%); border-radius: 50%; }
        .cp-cursor.round { width: 16px; height: 16px; border: 2px solid #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35), 0 1px 3px rgb(0 0 0 / 0.4); }
        .cp-cursor.bar { width: 16px; height: 16px; top: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35), 0 1px 3px rgb(0 0 0 / 0.4); }

        .cp-grid { display: grid; grid-template-columns: repeat(6, 32px); gap: 8px; }
        .cp-span-1 { grid-column: span 1; } .cp-span-2 { grid-column: span 2; } .cp-span-3 { grid-column: span 3; }
        .cp-span-4 { grid-column: span 4; } .cp-span-5 { grid-column: span 5; } .cp-span-6 { grid-column: span 6; }
        .cp-field {
            min-width: 0; height: 32px; padding: 0 10px;
            display: flex; align-items: center; gap: 6px;
            background: var(--cp-field); border-radius: var(--radius-lg, 8px);
            transition: box-shadow 0.15s;
        }
        .cp-field:focus-within { box-shadow: inset 0 0 0 1px var(--cp-primary); }
        .cp-label { font-size: 12px; color: var(--cp-muted); flex-shrink: 0; }
        .cp-input {
            flex: 1; min-width: 0; width: 100%; padding: 0; height: 100%;
            background: transparent; border: none; outline: none;
            color: var(--cp-fg); font: inherit; font-size: 12px; text-align: right;
        }
        .cp-input.hex { text-transform: uppercase; }

        .cp-icon-btn {
            width: 32px; height: 32px; flex-shrink: 0; padding: 0; border: none; font: inherit;
            display: flex; align-items: center; justify-content: center;
            background: transparent; border-radius: var(--radius-lg, 8px); color: var(--cp-muted);
            cursor: pointer; transition: background-color 0.15s, color 0.15s, opacity 0.15s;
        }
        .cp-icon-btn svg { width: 16px; height: 16px; display: block; }
        .cp-icon-btn:hover { background: var(--cp-hover); color: var(--cp-fg); }
        /* A button whose menu is open looks hovered until the menu closes */
        .cp-icon-btn.menu-open { background: var(--cp-hover); color: var(--cp-fg); }
        .cp-icon-btn.active { background: var(--cp-selected); color: var(--cp-fg); }
        .cp-icon-btn.active svg.cp-fill { fill: currentColor; }
        /* Reset is dimmed until there is something to reset */
        .cp-icon-btn.reset:disabled { opacity: 0.4; cursor: default; background: transparent; color: var(--cp-muted); }
        .cp-icon-btn.reset.modified { color: var(--cp-fg); }

        .cp-fav-grid { display: grid; grid-template-columns: repeat(8, 22px); gap: 8px; } /* 8 x 22px + 7 x 8px = 232px */
        .cp-fav-empty { grid-column: span 8; height: 22px; line-height: 22px; font-size: 12px; color: var(--cp-muted); text-align: center; }
        .cp-swatch {
            position: relative; width: 22px; height: 22px; padding: 0; border: none; border-radius: 50%; cursor: pointer;
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cp-fg) 15%, transparent);
            transition: box-shadow 0.15s;
        }
        .cp-swatch:hover { box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-muted); }
        .cp-swatch.active { box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-fg); }
        .cp-swatch.menu-target:not(.active) { box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-muted); }
        /* A removed favorite shrinks away before the row closes the gap */
        .cp-swatch.removing { animation: cp-remove 0.14s ease-in forwards; pointer-events: none; }
        @keyframes cp-remove { to { transform: scale(0.3); opacity: 0; } }
        .cp-swatch.marking-delete { box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-destructive); }
        /* Reordering: the slot where the carried color will land stays as a faint copy */
        .cp-swatch.drag-source, .cp-swatch.drag-source:hover { opacity: 0.25; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cp-fg) 15%, transparent); }
        .cp-panel.fav-dragging, .cp-panel.fav-dragging * { cursor: grabbing !important; }
        .cp-fav-ghost {
            position: fixed; z-index: 10001; width: 22px; height: 22px; border-radius: 50%; pointer-events: none;
            box-shadow: 0 4px 12px rgb(0 0 0 / 0.45), inset 0 0 0 1px rgb(255 255 255 / 0.15);
            transform: scale(1.15);
        }
        /* The cross is an SVG centered in the circle (a text glyph sits off-center because of font metrics) */
        .cp-swatch.marking-delete::after {
            content: ""; position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
            background: rgb(0 0 0 / 0.5) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' fill='none' stroke='white' stroke-width='1.6' stroke-linecap='round'%3E%3Cpath d='M2 2l6 6M8 2l-6 6'/%3E%3C/svg%3E") center / 10px 10px no-repeat;
        }

        .cp-swatch.more {
            display: flex; align-items: center; justify-content: center;
            background: var(--cp-field); color: var(--cp-muted);
            box-shadow: none;
        }
        .cp-swatch.more svg { width: 14px; height: 14px; display: block; }
        .cp-swatch.more:hover { color: var(--cp-fg); box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-muted); }
        .cp-swatch.more.marking-delete { box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-destructive); }
        /* The overlay's top is see-through: its first row is the real inline row underneath (no copy laid over it,
           so nothing can shift by a pixel when it opens). Only the rows below have a background. */
        .cp-fav-popover {
            position: absolute; z-index: 1; width: calc(${CONTENT_WIDTH}px + ${FAV_POPOVER_INSET * 2}px);
            border: 1px solid var(--cp-stroke); border-radius: var(--radius-xl, 12px); overflow: hidden;
            box-shadow: var(--interface-floating-panel-shadow, 0 2px 16px 0 rgb(0 0 0 / 0.4));
            pointer-events: none;
            animation: cp-unfold ${FAV_ANIM_MS}ms linear;
        }
        .cp-fav-popover-rest {
            margin-top: ${FAV_POPOVER_INSET - 1 + 22 + FAV_RING}px; padding: ${8 - FAV_RING}px 7px 7px;
            background: var(--cp-surface); pointer-events: auto;
        }
        /* Closing is the opening played backwards: same keyframes, same duration, same steady (linear) speed,
           so every frame of the fold is a frame of the unfold. Its own name only because a finished animation
           doesn't restart when just its direction changes. */
        .cp-fav-popover.closing { animation: cp-fold ${FAV_ANIM_MS}ms linear reverse forwards; }
        .cp-fav-popover.closing .cp-fav-popover-rest { pointer-events: none; }
        /* The overlay's first row lies exactly over the inline row, so it unfolds down from it and folds back into it.
           Negative insets keep the shadow; only the bottom edge moves. */
        @keyframes cp-unfold { from { clip-path: inset(-24px -24px calc(100% - ${FAV_FIRST_ROW}px) -24px); } to { clip-path: inset(-24px); } }
        @keyframes cp-fold { from { clip-path: inset(-24px -24px calc(100% - ${FAV_FIRST_ROW}px) -24px); } to { clip-path: inset(-24px); } }

        @media (prefers-reduced-motion: reduce) {
            .cp-fav-popover, .cp-fav-popover.closing, .cp-swatch.removing { animation-duration: 1ms; }
        }

        /* Menus (a favorite's right-click menu, the Effects menu): same measurements and tokens as the frontend's
           context menu (p-1, rounded-lg, border, shadow-lg; items min-h-8, px-3 py-1.5, gap-2, rounded-md, text-sm),
           only as wide as their items */
        .cp-menu {
            position: fixed; z-index: 2; width: max-content; padding: 4px;
            background: var(--cp-surface); color: var(--cp-fg);
            border: 1px solid var(--cp-stroke); border-radius: var(--radius-lg, 8px);
            box-shadow: var(--interface-floating-panel-shadow, 0 2px 16px 0 rgb(0 0 0 / 0.4));
        }
        .cp-menu-item {
            display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 6px 12px;
            border: none; border-radius: var(--radius-md, 6px); background: transparent; color: inherit; cursor: default; outline: none;
            font: inherit; font-size: 14px; line-height: 20px; text-align: left; white-space: nowrap;
        }
        .cp-menu-item:hover, .cp-menu-item:focus-visible { background: var(--cp-hover); }
        /* Destructive, like the frontend's text-destructive with hover:bg-destructive/10 */
        .cp-menu-item.danger { color: var(--cp-destructive); }
        .cp-menu-item.danger:hover, .cp-menu-item.danger:focus-visible { background: color-mix(in srgb, var(--cp-destructive) 10%, transparent); }
        .cp-menu-item svg { width: 16px; height: 16px; flex-shrink: 0; display: block; }
        /* Effects menu: opens beside the panel, so Cancel and Done stay reachable; as wide as the panel's content.
           One row per effect, a check at the right edge when it's on; an effect's settings follow it while it's on. */
        .cp-menu.effects, .cp-menu.presets { width: ${CONTENT_WIDTH}px; }
        .cp-menu-sep { height: 1px; margin: 4px 0; background: var(--cp-stroke); }
        .cp-menu-empty { padding: 6px 12px; font-size: 12px; line-height: 20px; color: var(--cp-muted); }
        /* Presets: a small node in the preset's colors and shape (header strip over the body), the name, and a tag on
           the default one. Ten rows, then the list scrolls. */
        .cp-preset-list { max-height: 320px; overflow-y: auto; }
        .cp-preset-chip {
            width: 16px; height: 16px; flex-shrink: 0; border-radius: 4px;
            background: linear-gradient(var(--cp-chip-h) 0 6px, var(--cp-chip-b) 6px);
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cp-fg) 15%, transparent);
        }
        .cp-preset-chip.box { border-radius: 0; }
        .cp-preset-chip.card { border-radius: 4px 0; }
        .cp-preset-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
        .cp-preset-tag { flex-shrink: 0; font-size: 12px; color: var(--cp-muted); }
        /* The preset whose right-click menu is open looks hovered until it closes */
        .cp-menu-item.menu-target { background: var(--cp-hover); }
        .cp-rename {
            flex: 1; min-width: 0; height: 20px; margin: 0 -4px; padding: 0 4px;
            background: var(--cp-field); color: var(--cp-fg); border: none; border-radius: var(--radius-sm, 4px);
            outline: 1px solid var(--cp-primary); font: inherit; font-size: 14px;
        }
        .cp-menu-item .cp-check { margin-left: auto; }
        .cp-menu-item[aria-checked="false"] .cp-check { visibility: hidden; }
        /* A setting: label, slider, value. Indented to the effect's name; 52 + 8 + 72 + 8 + 34 = 174px */
        .cp-setting {
            display: grid; grid-template-columns: 52px 72px 34px; gap: 8px; align-items: center;
            height: 32px; padding: 0 12px 0 36px; font-size: 12px;
        }
        .cp-setting-label { color: var(--cp-muted); }
        .cp-setting-value { text-align: right; }
        /* An on/off setting: a menu row of its own, indented like a slider's label, its check under the effect's */
        .cp-menu-item.cp-setting-toggle { padding-left: 36px; font-size: 12px; line-height: 16px; }
        .cp-setting-toggle .cp-setting-label { flex: 1; }
        /* The slider only stops on fixed steps: our own track with a dot per step, the native range input on top
           for the thumb, dragging and keys. The thumb's center runs from 6px to 66px, so steps land on whole pixels. */
        .cp-slider { position: relative; height: 16px; --p: 0; }
        .cp-slider-track {
            position: absolute; left: 0; right: 0; top: 6px; height: 4px; border-radius: 2px; pointer-events: none;
            background: linear-gradient(to right, var(--cp-primary) 0 calc(6px + 60px * var(--p)), var(--cp-selected) 0);
        }
        .cp-slider.centered .cp-slider-track {
            background: linear-gradient(to right, var(--cp-selected) 0 calc(6px + 60px * var(--lo)), var(--cp-primary) 0 calc(6px + 60px * var(--hi)), var(--cp-selected) 0);
        }
        .cp-slider-stop {
            position: absolute; top: 1px; width: 2px; height: 2px; margin-left: -1px; border-radius: 50%;
            background: var(--cp-muted);
        }
        .cp-slider-stop.filled { background: rgb(255 255 255 / 0.75); }
        .cp-range {
            position: absolute; inset: 0; width: 100%; height: 16px; margin: 0; padding: 0;
            -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; outline: none;
        }
        .cp-range::-webkit-slider-runnable-track { height: 16px; background: transparent; border: none; }
        .cp-range::-moz-range-track { height: 16px; background: transparent; border: none; }
        .cp-range::-webkit-slider-thumb {
            -webkit-appearance: none; appearance: none; width: 12px; height: 12px; margin-top: 2px; border: none; border-radius: 50%;
            background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35), 0 1px 3px rgb(0 0 0 / 0.4);
        }
        .cp-range::-moz-range-thumb {
            width: 12px; height: 12px; border: none; border-radius: 50%;
            background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35), 0 1px 3px rgb(0 0 0 / 0.4);
        }
        .cp-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 2px var(--cp-primary); }
        .cp-range:focus-visible::-moz-range-thumb { box-shadow: 0 0 0 2px var(--cp-primary); }

        .cp-shape-row { display: flex; padding: 2px; background: var(--cp-field); border-radius: var(--radius-lg, 8px); }
        .cp-shape-btn {
            flex: 1 1 0; height: 28px; padding: 0; border: none; border-radius: var(--radius-md, 6px); /* 4 equal 47px segments */
            display: flex; align-items: center; justify-content: center;
            background: transparent; color: var(--cp-muted); cursor: pointer;
            transition: background-color 0.15s, color 0.15s;
        }
        .cp-shape-btn svg { width: 16px; height: 16px; display: block; }
        .cp-shape-btn:hover { color: var(--cp-fg); }
        .cp-shape-btn.active { background: var(--cp-selected); color: var(--cp-fg); }
        .cp-icon-btn:disabled { opacity: 0.4; cursor: default; background: transparent; color: var(--cp-muted); }

        .cp-btn {
            height: 32px; padding: 0 12px; border: none; border-radius: var(--radius-lg, 8px);
            font: inherit; font-size: 14px; font-weight: 500; cursor: pointer;
            transition: background-color 0.15s, filter 0.15s;
        }
        .cp-btn.cancel { background: var(--cp-field); color: var(--cp-fg); }
        .cp-btn.cancel:hover { background: var(--cp-hover); }
        .cp-btn.done { background: var(--cp-primary); color: #fff; }
        .cp-btn.done:hover { filter: brightness(1.1); }
        .cp-btn:focus-visible, .cp-shape-btn:focus-visible, .cp-icon-btn:focus-visible { outline: 1px solid var(--cp-primary); outline-offset: 1px; }
        .cp-swatch:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--cp-surface), 0 0 0 3.5px var(--cp-primary); }
    `;
    document.head.appendChild(cssStyle);
}

const HUE_INSET = 8;       // half of the hue thumb, so the thumb stays inside the bar

// Lucide shapes. Icons whose drawing is larger or off-center get their own viewBox, so every icon
// fills the same 20/24 box and sits exactly in the middle of its button (measured, not eyeballed).
const svgIcon = (paths, { cls = "", viewBox = "0 0 24 24", stroke = 2 } = {}) =>
    `<svg class="${cls}" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICONS = {
    grip: '<svg viewBox="0 0 15 3" fill="currentColor" aria-hidden="true"><circle cx="1.5" cy="1.5" r="1.5"/><circle cx="7.5" cy="1.5" r="1.5"/><circle cx="13.5" cy="1.5" r="1.5"/></svg>',
    reset: svgIcon('<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>'),
    eyedropper: svgIcon('<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>',
        { viewBox: "-1.205 -1.255 26.46 26.46", stroke: 2.205 }),
    star: svgIcon('<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
        { cls: "cp-fill", viewBox: "-1.2 -1.65 26.4 26.4", stroke: 2.2 }),
    more: svgIcon('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>', { stroke: 2.5 }),
    collapse: svgIcon('<path d="m18 15-6-6-6 6"/>', { stroke: 2.5 }),
    trash: svgIcon('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>'),
    // Node shapes, drawn the way the frontend draws them: Box has square corners, Round rounds all four,
    // Card rounds top-left and bottom-right. Default (no shape set) is the dashed outline.
    shapeDefault: svgIcon('<path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/><path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/><path d="M9 3h1"/><path d="M9 21h1"/><path d="M14 3h1"/><path d="M14 21h1"/><path d="M3 9v1"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M21 14v1"/>'),
    shapeBox: svgIcon('<rect x="3" y="3" width="18" height="18" stroke-linejoin="miter"/>'),
    shapeRound: svgIcon('<rect x="3" y="3" width="18" height="18" rx="6"/>'),
    shapeCard: svgIcon('<path d="M9 3h12v12a6 6 0 0 1-6 6H3V9a6 6 0 0 1 6-6z"/>'),
    // A node with a filled title bar
    darkerHeader: svgIcon('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M6 3h12a3 3 0 0 1 3 3v4H3V6a3 3 0 0 1 3-3z" fill="currentColor"/>'),
    // A node with a line around it
    outline: svgIcon('<rect x="7" y="7" width="10" height="10" rx="2"/><rect x="3" y="3" width="18" height="18" rx="5"/>'),
    // A node whose fields are filled
    tint: svgIcon('<rect x="3" y="3" width="18" height="18" rx="3"/><rect x="7" y="8" width="10" height="3" rx="1" fill="currentColor"/><rect x="7" y="13" width="10" height="3" rx="1" fill="currentColor"/>'),
    // A node with a bar down its left edge
    stripe: svgIcon('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M6 3h2v18H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z" fill="currentColor"/>'),
    effects: svgIcon('<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>'),
    check: svgIcon('<path d="M20 6 9 17l-5-5"/>', { cls: "cp-check", viewBox: "0 -0.5 24 24" }),
    // Presets: a book of swatches
    presets: svgIcon('<path d="M11 17a4 4 0 0 1-8 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2Z"/><path d="M16.7 13H19a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7"/><path d="M7 17h.01"/><path d="m11 8 2.3-2.3a2.4 2.4 0 0 1 3.404.004L18.6 7.6a2.4 2.4 0 0 1 .026 3.434L9.9 19.8"/>'),
    plus: svgIcon('<path d="M5 12h14"/><path d="M12 5v14"/>'),
    pin: svgIcon('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>'),
    pinOff: svgIcon('<path d="M12 17v5"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/><path d="m2 2 20 20"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/>'),
    rename: svgIcon('<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>'),
    update: svgIcon('<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'),
};


const $el = (tag, props = {}, children = []) => {
    const el = document.createElement(tag);
    if (props.className) el.className = props.className;
    if (props.style) Object.assign(el.style, props.style);
    if (props.attrs) Object.entries(props.attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (props.events) Object.entries(props.events).forEach(([k, v]) => el.addEventListener(k, v));
    if (props.html) el.innerHTML = props.html;
    if (props.text) el.textContent = props.text;
    if (props.parent) props.parent.appendChild(el);
    children.forEach(child => child && el.appendChild(child));
    return el;
};

const ColorUtils = {
    HEX_REGEX: /^#?([0-9A-F]{3}){1,2}$/i,
    isCompleteHex: (hex) => ColorUtils.HEX_REGEX.test(hex),
    hexToRgb: (hex) => {
        if (!hex || typeof hex !== 'string') return { r: 0, g: 0, b: 0 };
        hex = hex.replace(/[^0-9A-F]/gi, '');
        if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
        const num = parseInt(hex, 16);
        return isNaN(num) ? { r: 0, g: 0, b: 0 } : { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    },
    rgbToHex: (r, g, b) => "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1),
    rgbToHsv: (r, g, b) => {
        r /= 255, g /= 255, b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        let h = 0, s = (max === 0 ? 0 : d / max), v = max;
        if (max !== min) {
            h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
        }
        return { h, s, v };
    },
    hsvToRgb: (h, s, v) => {
        const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
        const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6] || [0, 0, 0];
        return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
    }
};

const FavoritesManager = {
    KEY: "ComfyUI_CustomColorNode_Favorites",
    MAX: 39, // 7 in the panel's row (the 8th spot is "more"), the rest in 4 full rows of 8 in the overlay
    load: () => {
        try {
            const favs = JSON.parse(localStorage.getItem(FavoritesManager.KEY));
            // Ignore anything that isn't a list of HEX strings (e.g. hand-edited or corrupted storage), and spell
            // every color the way the picker does (#rrggbb, lowercase) so has/toggle/remove always agree
            if (!Array.isArray(favs)) return [];
            const norm = favs.filter(c => typeof c === "string" && ColorUtils.isCompleteHex(c)).map(c => {
                const { r, g, b } = ColorUtils.hexToRgb(c);
                return ColorUtils.rgbToHex(r, g, b);
            });
            return [...new Set(norm)];
        } catch { return []; }
    },
    save: (c) => localStorage.setItem(FavoritesManager.KEY, JSON.stringify(c)),
    has: (h) => FavoritesManager.load().includes(h),
    isFull: () => FavoritesManager.load().length >= FavoritesManager.MAX,
    remove: (hex) => FavoritesManager.save(FavoritesManager.load().filter(c => c.toLowerCase() !== hex.toLowerCase())),
    toggle: (hex) => {
        let favs = FavoritesManager.load();
        const idx = favs.indexOf(hex);
        if (idx > -1) favs.splice(idx, 1);
        else {
            favs.unshift(hex);
            if (favs.length > FavoritesManager.MAX) favs.pop();
        }
        FavoritesManager.save(favs);
    }
};

// ============================================================================
// MAIN CLASS EXPORT
// ============================================================================

export class LovelyColorPicker {
    static isOpen = false;

    /**
     * @param {object} options
     * @param {string} [options.color] Initial HEX color shown in the picker.
     * @param {string} [options.title] Header text.
     * @param {(hex: string) => void} [options.onChange] Called on every user change (never on open).
     * @param {() => void} [options.onCancel] Restores the original state. Without it, Cancel re-applies the initial color.
     * @param {() => void} [options.onReset] Restores the original state for the Reset button. Without it, Reset re-applies the initial color.
     * @param {(reason: "done" | "cancel" | "undo") => void} [options.onClose] Called exactly once when the picker closes:
     *     "done" (Done, Enter, click outside, a dropped workflow), "cancel" (Cancel, Esc) or "undo" (Ctrl/Cmd+Z or Y).
     * @param {() => boolean} [options.isModified] Whether any item differs from its original; drives the Reset button.
     * @param {boolean} [options.showReset] Show the Reset button (default true).
     * @param {object|null} [options.shapeConfig] { initialShapes, initialDarkerHeader, onShapeChange, onHeaderStyleChange } for nodes.
     * @param {object|null} [options.canvas] LGraphCanvas. When given, the whole session is recorded as one undo step.
     */
    constructor({
        color = "#000000",
        title = "Select Color",
        onChange = null,
        onCancel = null,
        onReset = null,
        onClose = null,
        isModified = null,
        showReset = true,
        shapeConfig = null,
        canvas = null,
    } = {}) {
        LovelyColorPicker.isOpen = true;
        document.body.classList.add("cp-picker-open");
        this.canvas = canvas;

        this.onColorChange = onChange;
        this.onCancel = onCancel;
        this.onReset = onReset;
        this.onClose = onClose;
        this.isModified = isModified;
        // Normalize to 6-digit lowercase so "#533" and "#553333" compare equal
        const start = ColorUtils.isCompleteHex(color) ? ColorUtils.hexToRgb(color) : { r: 0, g: 0, b: 0 };
        this.initialColor = ColorUtils.rgbToHex(start.r, start.g, start.b);
        this.title = title;
        this.hideReset = !showReset;
        this.isPicking = false;

        // Shape config: { initialShapes: [...], initialDarkerHeader: bool, onShapeChange: fn, onHeaderStyleChange: fn }
        this.shapeConfig = shapeConfig;
        this.currentShape = shapeConfig?.initialShapes?.[0] ?? null;

        // Presets (nodes only): { list, defaultId, save, update, rename, remove, setDefault, apply, chip }, see openNodeColorPicker
        this.presetConfig = shapeConfig?.presets ?? null;

        // Darker header config
        this.darkerHeader = shapeConfig?.initialDarkerHeader ?? false;
        this.onHeaderStyleChange = shapeConfig?.onHeaderStyleChange ?? null;

        // Effects config (outline): on/off per effect, for nodes
        // effectDefs: { name: { label, settings? } } in menu order. A value is null (off), true (on) or the effect's settings.
        this.effectDefs = shapeConfig?.effectDefs ?? {};
        this.effects = { ...(shapeConfig?.initialEffects ?? {}) };
        this.onEffectChange = shapeConfig?.onEffectChange ?? null;

        // Init State
        const startRgb = ColorUtils.hexToRgb(this.initialColor);
        this.state = ColorUtils.rgbToHsv(startRgb.r, startRgb.g, startRgb.b);

        // Everything changed until the picker closes becomes one undo step
        this.canvas?.emitBeforeChange?.();
        try {
            this.render();
            // Opening the picker only shows the current color; nothing is applied until the user changes something
            this.updateUI(null, false);
            // Place it once everything is filled in (the favorites row has a height only now)
            if (lastPanelPosition) this.placePanel(lastPanelPosition.left, lastPanelPosition.top);
            else this.centerPanel();
            this.bindGlobalEvents();
        } catch (e) {
            this.close();
            throw e;
        }
    }

    render() {
        this.el = $el("div", { className: "cp-panel", events: { pointerdown: (e) => {
            e.stopPropagation();
            // A preset's right-click menu sits over the Presets menu: a press anywhere else closes only it
            if (this.subMenu) {
                if (this.subMenu.el.contains(e.target)) return;
                this.closeSubMenu();
            }
            if (this.menu) {
                if (this.menu.el.contains(e.target)) return; // the menu handles its own clicks
                // A press on the button that opened it is left to that button (a second click closes it)
                if (!(this.menu.keepOnAnchor && this.menu.anchor.contains(e.target))) this.closeMenu();
            }
            if (this.favPopover && !this.favPopover.contains(e.target) && !this.favContainer.contains(e.target)) this.closeFavorites();
            // The panel moves only by its grip
            if (this.gripEl.contains(e.target)) this.startPanelDrag(e);
        } }});

        // Grip (drag handle) and header
        this.gripEl = $el("div", { className: "cp-grip", html: ICONS.grip, attrs: { title: "Drag to move" }, parent: this.el });
        this.headerEl = $el("div", { className: "cp-header", parent: this.el });
        const titleEl = $el("div", { className: "cp-title", parent: this.headerEl });
        this.titleDot = $el("span", { className: "cp-title-dot", attrs: { "aria-hidden": "true" }, parent: titleEl });
        $el("span", { className: "cp-title-text", text: this.title, attrs: { title: this.title }, parent: titleEl });
        // Presets (nodes only): a button at the header's end, in the same column as the Effects button below
        if (this.presetConfig) {
            this.presetsBtn = $el("button", {
                className: "cp-icon-btn presets", html: ICONS.presets,
                attrs: { type: "button", title: "Presets", "aria-label": "Presets", "aria-haspopup": "menu", "aria-expanded": "false" },
                events: { click: (e) => this.togglePresetsMenu(e) },
                parent: this.headerEl
            });
        }

        // SV Canvas
        const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
        const svWrap = $el("div", { className: "cp-canvas-wrap", style: { height: "150px", cursor: "crosshair" }, parent: this.el });
        this.svCanvas = $el("canvas", { attrs: { width: CONTENT_WIDTH * dpr, height: 150 * dpr }, style: { width: "100%", height: "100%", display: "block" }, parent: svWrap });
        this.svCursor = $el("div", { className: "cp-cursor round", parent: svWrap });
        this.bindDrag(svWrap, (x, y) => { this.state.s = x; this.state.v = 1 - y; this.updateUI(); });

        // Hue Canvas
        const hueWrap = $el("div", { className: "cp-canvas-wrap hue", style: { height: "12px", cursor: "ew-resize" }, parent: this.el });
        this.hueCanvas = $el("canvas", { attrs: { width: CONTENT_WIDTH * dpr, height: 12 * dpr }, style: { width: "100%", height: "100%", display: "block" }, parent: hueWrap });
        this.hueCursor = $el("div", { className: "cp-cursor bar", parent: hueWrap });
        // The thumb travels between the bar's rounded ends, so it never sticks out past the panel's content edge
        this.bindDrag(hueWrap, (x, y) => { this.state.h = x; this.updateUI(); }, HUE_INSET);
        this.drawHueCanvas();

        // RGB Inputs
        // R, G, B and the HEX row share one grid, so their edges line up
        const fields = $el("div", { className: "cp-grid", parent: this.el });
        this.rgbInputs = {};
        ['r', 'g', 'b'].forEach(key => {
            const col = $el("label", { className: "cp-field cp-span-2", parent: fields });
            $el("span", { className: "cp-label", text: key.toUpperCase(), parent: col });
            this.rgbInputs[key] = $el("input", { 
                className: "cp-input", attrs: { type: "text", maxlength: 3 }, 
                events: { 
                    pointerdown: e => e.stopPropagation(),
                    input: (e) => {
                        // Allow only digits 0-9
                        let clean = e.target.value.replace(/\D/g, '');
                        let val = clean ? Math.min(255, parseInt(clean)) : 0;
                        e.target.value = clean ? String(val) : '0';
                        const cur = this.getCurrentRgb(); cur[key] = val;
                        this.state = ColorUtils.rgbToHsv(cur.r, cur.g, cur.b);
                        this.updateUI('rgb');
                    }
                },
                parent: col 
            });
        });

        // Hex (its width is set below, once we know how many buttons share the row)
        const ctrlRow = fields;
        const hexField = $el("label", { className: "cp-field", parent: ctrlRow });
        $el("span", { className: "cp-label", text: "HEX", parent: hexField });
        this.hexInput = $el("input", { 
            className: "cp-input hex", attrs: { maxlength: 7, spellcheck: "false" }, 
            events: {
                pointerdown: e => e.stopPropagation(),
                // Applied while typing only at 6 digits, so "abcdef" doesn't flash #AABBCC on the way.
                // A 3-digit value is expanded when the field is left or Enter is pressed.
                input: (e) => {
                    let clean = e.target.value.replace(/[^0-9a-f]/gi, '').substring(0, 6);
                    e.target.value = "#" + clean;
                    if (clean.length === 6) {
                        const rgb = ColorUtils.hexToRgb("#" + clean);
                        this.state = ColorUtils.rgbToHsv(rgb.r, rgb.g, rgb.b);
                        this.updateUI('hex');
                    }
                },
                blur: () => this.commitHexInput(),
            },
            parent: hexField
        });

        // Reset Btn
        if (!this.hideReset) {
            this.resetBtn = $el("button", { 
                className: "cp-icon-btn reset", html: ICONS.reset, attrs: { type: "button", title: "Reset to original color", "aria-label": "Reset to original color" },
                events: { click: () => this.reset() },
                parent: ctrlRow 
            });
        }

        // Eyedropper. Browsers only offer it on HTTPS or localhost, and only Chromium has it at all: without it the
        // button stays, greyed out, and says why (ComfyUI opened with --listen over plain HTTP loses it, issue #12)
        const eyedropperOff = !window.EyeDropper && (window.isSecureContext === false
            ? "The eyedropper needs HTTPS or localhost (the browser turns it off on plain HTTP)"
            : "This browser has no eyedropper (Chrome and Edge have it)");
        $el("button", {
            className: "cp-icon-btn eyedropper",
            html: ICONS.eyedropper,
            attrs: { type: "button", title: eyedropperOff || "Pick color from screen", "aria-label": eyedropperOff || "Pick color from screen" },
            events: { click: () => this.activateEyedropper() },
            parent: ctrlRow
        }).disabled = !!eyedropperOff;

        // Favorites
        this.starBtn = $el("button", { 
            className: "cp-icon-btn", html: ICONS.star,
            attrs: { type: "button", title: "Add to favorites", "aria-label": "Add to favorites" },
            events: {
                click: () => {
                    FavoritesManager.toggle(this.getCurrentHex());
                    this.updateUI(null, false);
                },
                mouseenter: () => {
                    // Full list: show which color will be dropped (the oldest; if it's hidden, the "more" button)
                    if (!FavoritesManager.has(this.getCurrentHex()) && FavoritesManager.isFull()) {
                        this.oldestFavoriteElement()?.classList.add("marking-delete");
                    }
                },
                mouseleave: () => this.el.querySelectorAll(".marking-delete").forEach(e => e.classList.remove("marking-delete"))
            },
            parent: ctrlRow
        });

        // The HEX field takes whatever columns the buttons leave free
        const buttonCount = ctrlRow.querySelectorAll(".cp-icon-btn").length;
        hexField.classList.add(`cp-span-${6 - buttonCount}`);

        // Fav Container
        this.favContainer = $el("div", { className: "cp-fav-grid", parent: this.el });

        // Node style (only for nodes): the shape switch, then the darker header and Effects buttons in the last columns
        if (this.shapeConfig) {
            const toggles = this.onEffectChange ? 2 : 1;
            const styleRow = $el("div", { className: "cp-grid", parent: this.el });
            const shapeRow = $el("div", { className: `cp-shape-row cp-span-${6 - toggles}`, attrs: { role: "group", "aria-label": "Node shape" }, parent: styleRow });
            this.shapeButtons = {};
            // Array keeps "Default" first (object keys would put the numbers first)
            const shapes = [["null", "Default", ICONS.shapeDefault], ["1", "Box", ICONS.shapeBox], ["2", "Round", ICONS.shapeRound], ["4", "Card", ICONS.shapeCard]];
            shapes.forEach(([value, name, icon]) => {
                const shapeVal = value === "null" ? null : parseInt(value);
                const btn = $el("button", {
                    className: `cp-shape-btn ${shapeVal === this.currentShape ? "active" : ""}`,
                    html: icon,
                    attrs: { type: "button", title: `${name} shape`, "aria-label": `${name} shape`, "aria-pressed": String(shapeVal === this.currentShape) },
                    events: {
                        click: () => this.setShape(shapeVal)
                    },
                    parent: shapeRow
                });
                this.shapeButtons[value] = btn;
            });

            this.darkerHeaderBtn = $el("button", {
                className: `cp-icon-btn darker ${this.darkerHeader ? "active" : ""}`,
                html: ICONS.darkerHeader,
                attrs: { type: "button", "aria-label": "Darker header", "aria-pressed": String(this.darkerHeader) },
                events: { click: () => this.toggleDarkerHeader() },
                parent: styleRow
            });
        }

        // Effects (only for nodes, Nodes 2.0): one button that opens a menu with every effect
        if (this.shapeConfig && this.onEffectChange) {
            this.effectsBtn = $el("button", {
                className: "cp-icon-btn effects",
                html: ICONS.effects,
                attrs: { type: "button", "aria-label": "Effects", "aria-haspopup": "menu", "aria-expanded": "false" },
                events: { click: (e) => this.toggleEffectsMenu(e) },
                parent: this.darkerHeaderBtn.parentElement
            });
            this.effectsBtn.disabled = this.shapeConfig.effectsSupported === false;
            this.updateEffectsButton();
        }

        // Footer
        const footer = $el("div", { className: "cp-grid", parent: this.el });
        $el("button", { className: "cp-btn cancel cp-span-3", text: "Cancel", events: { click: () => this.cancel() }, parent: footer });
        $el("button", { className: "cp-btn done cp-span-3", text: "Done", events: { click: () => this.close() }, parent: footer });

        document.body.appendChild(this.el);
    }

    /** Puts the panel at (left, top), kept inside the window, in whole pixels */
    placePanel(left, top) {
        const maxLeft = Math.max(PANEL_MARGIN, window.innerWidth - this.el.offsetWidth - PANEL_MARGIN);
        const maxTop = Math.max(PANEL_MARGIN, window.innerHeight - this.el.offsetHeight - PANEL_MARGIN);
        this.position = {
            left: Math.round(Math.min(Math.max(left, PANEL_MARGIN), maxLeft)),
            top: Math.round(Math.min(Math.max(top, PANEL_MARGIN), maxTop))
        };
        this.el.style.left = `${this.position.left}px`;
        this.el.style.top = `${this.position.top}px`;
    }

    centerPanel() {
        this.placePanel((window.innerWidth - this.el.offsetWidth) / 2, (window.innerHeight - this.el.offsetHeight) / 2);
    }

    startPanelDrag(e) {
        if (e.button !== 0) return;
        // Without this, Chrome can start a native drag of whatever lies under the panel (e.g. a workflow tab)
        // and cancel ours. It also keeps focus from moving, so take it out of our inputs like a normal click would.
        e.preventDefault();
        if (this.el.contains(document.activeElement)) document.activeElement.blur();
        const handle = this.gripEl;
        const start = { x: e.clientX, y: e.clientY, left: this.position.left, top: this.position.top };
        let dragging = false;
        handle.setPointerCapture?.(e.pointerId);
        const move = (ev) => {
            const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
            if (!dragging) {
                if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
                dragging = true;
                this.el.classList.add("dragging");
            }
            this.placePanel(start.left + dx, start.top + dy);
        };
        const end = () => {
            handle.removeEventListener("pointermove", move);
            handle.removeEventListener("pointerup", end);
            handle.removeEventListener("pointercancel", end);
            if (!dragging) return;
            this.el.classList.remove("dragging");
            lastPanelPosition = { ...this.position };
        };
        handle.addEventListener("pointermove", move);
        handle.addEventListener("pointerup", end);
        handle.addEventListener("pointercancel", end);
    }

    bindGlobalEvents() {
        this.clickOutsideHandler = (e) => {
            if (!this.el || this.isPicking) return;
            if (this.el.contains(e.target)) return;
            if (this.menu) {
                // Like any context menu: the outside click only closes the menu
                e.stopPropagation();
                this.closeMenu();
                return;
            }
            this.close();
        };
        setTimeout(() => {
            if (this.clickOutsideHandler) document.addEventListener("pointerdown", this.clickOutsideHandler, { capture: true });
        }, 100);

        // Esc cancels and Enter applies, like the frontend's dialogs.
        // Ctrl/Cmd+Z or Y outside our inputs, or a workflow dropped on the page: finish the session first
        // so the undo step is closed before the graph changes under us
        this.keyHandler = (e) => {
            if (this.isPicking) return; // Esc there belongs to the eyedropper
            if (this.favDrag) {
                // While a favorite is carried, keys do nothing else; Esc puts it back
                e.preventDefault();
                e.stopPropagation();
                if (e.key === "Escape") this.favDrag.finish(false);
                return;
            }
            if (e.target?.classList?.contains("cp-rename")) return; // a preset's name being typed handles its own keys
            if (e.key === "Escape" && this.subMenu) {
                e.preventDefault();
                e.stopPropagation();
                const { anchor } = this.subMenu;
                this.closeSubMenu();
                if (anchor.isConnected) anchor.focus({ preventScroll: true });
                return;
            }
            if (e.key === "Escape" && this.menu) {
                e.preventDefault();
                e.stopPropagation();
                const { el, anchor } = this.menu;
                const hadFocus = el.contains(document.activeElement);
                this.closeMenu();
                if (hadFocus && anchor.isConnected) anchor.focus({ preventScroll: true });
                return;
            }
            if ((e.key === "ArrowDown" || e.key === "ArrowUp") && this.menu && e.target?.type !== "range") {
                // Up/Down walk the menu's items, wrapping around (on a slider they change its value instead)
                e.preventDefault();
                e.stopPropagation();
                const items = [...(this.subMenu ?? this.menu).el.querySelectorAll("button.cp-menu-item:not(:disabled)")];
                const i = items.indexOf(document.activeElement);
                const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1);
                items[next]?.focus({ preventScroll: true });
                return;
            }
            if (e.key === "Escape" && this.favPopover) {
                e.preventDefault();
                e.stopPropagation();
                this.closeFavorites();
                return;
            }
            const onOurButton = e.target?.tagName === "BUTTON" && this.el?.contains(e.target);
            // A slider is not a text field: Delete there must not reach the canvas (it would delete the node)
            const onSlider = e.target?.tagName === "INPUT" && e.target.type === "range";
            const inTextField = (e.target?.tagName === "INPUT" && !onSlider) || e.target?.tagName === "TEXTAREA" || e.target?.isContentEditable;
            // Typing in a field that isn't ours (another dialog, a search box): Enter, Esc and undo belong to it
            const ours = [this.el, this.menu?.el, this.subMenu?.el, this.favPopover].some(part => part?.contains(e.target));
            if (inTextField && !ours) return;
            if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && onOurButton && e.target.dataset.color) {
                // Alt+Left/Right move the focused favorite one place, the keyboard way to reorder
                e.preventDefault();
                e.stopPropagation();
                const favs = FavoritesManager.load(), from = favs.indexOf(e.target.dataset.color);
                const to = from + (e.key === "ArrowLeft" ? -1 : 1);
                if (from < 0 || to < 0 || to >= favs.length) return;
                const color = favs.splice(from, 1)[0];
                favs.splice(to, 0, color);
                FavoritesManager.save(favs);
                // Moved past the row's last slot: show the rest so focus can follow it
                if (to >= FAV_ROW - 1 && favs.length > FAV_ROW && !this.favPopover) this.openFavorites();
                this.renderFavoritesMoving();
                this.el.querySelector(`.cp-swatch[data-color="${color}"]`)?.focus({ preventScroll: true });
                return;
            }
            if ((e.key === "Delete" || e.key === "Backspace") && !inTextField) {
                // The canvas would delete the very nodes being edited (focus often stays on the node or canvas
                // after C or the context menu). On a focused favorite the key removes that color instead.
                e.preventDefault();
                e.stopPropagation();
                if (onOurButton && e.target.dataset.color) this.removeFavorite(e.target.dataset.color, e.target, { fromKeyboard: true });
                return;
            }
            if (e.key === "Escape" || (e.key === "Enter" && !e.isComposing && !onOurButton)) {
                e.preventDefault();
                e.stopPropagation();
                if (e.key === "Escape") this.cancel();
                else {
                    if (e.target === this.hexInput) this.commitHexInput();
                    this.close();
                }
                return;
            }
            if (!(e.ctrlKey || e.metaKey)) return;
            const key = e.key?.toLowerCase();
            if (key !== "z" && key !== "y") return;
            if (this.el?.contains(e.target) && e.target.tagName === "INPUT") return;
            this.close("undo");
        };
        this.dropHandler = () => this.close();
        // A smaller window pushes the panel back inside (a never-moved panel stays centered)
        this.resizeHandler = () => {
            if (lastPanelPosition) this.placePanel(this.position.left, this.position.top);
            else this.centerPanel();
        };
        window.addEventListener("resize", this.resizeHandler);
        window.addEventListener("keydown", this.keyHandler, { capture: true });
        window.addEventListener("drop", this.dropHandler, { capture: true });
    }

    bindDrag(el, cb, insetX = 0) {
        el.onpointerdown = (e) => {
            e.preventDefault(); e.stopPropagation();
            el.setPointerCapture(e.pointerId);
            const move = (ev) => {
                const r = el.getBoundingClientRect();
                const x = (ev.clientX - r.left - insetX) / (r.width - insetX * 2);
                cb(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)));
            };
            move(e);
            el.onpointermove = move;
            el.onpointerup = () => { el.releasePointerCapture(e.pointerId); el.onpointermove = null; el.onpointerup = null; };
        };
    }

    async activateEyedropper() {
        if (!window.EyeDropper) return;
        this.isPicking = true;
        try {
            const result = await new EyeDropper().open();
            this.applyColor(result.sRGBHex);
        } catch (e) {
            // Cancelled
        } finally {
            this.isPicking = false;
        }
    }

    applyColor(hex) {
        const rgb = ColorUtils.hexToRgb(hex);
        this.state = ColorUtils.rgbToHsv(rgb.r, rgb.g, rgb.b);
        this.updateUI();
    }

    reset() {
        const rgb = ColorUtils.hexToRgb(this.initialColor);
        this.state = ColorUtils.rgbToHsv(rgb.r, rgb.g, rgb.b);

        if (!this.onReset) {
            // Simple pickers (e.g. the Hex node) just re-apply the initial color
            this.updateUI();
            return;
        }

        // Owner restores the original color, shape and header style of every item
        this.onReset();
        if (this.shapeConfig) {
            this.currentShape = this.shapeConfig.initialShapes?.[0] ?? null;
            this.updateShapeButtons();
            this.setDarkerHeaderButton(this.shapeConfig.initialDarkerHeader ?? false);
            if (this.onEffectChange) {
                this.effects = { ...(this.shapeConfig.initialEffects ?? {}) };
                this.updateEffectsButton();
                if (this.menu?.anchor === this.effectsBtn) this.renderEffectsMenu();
            }
        }
        this.updateUI(null, false);
    }

    getCurrentRgb() { return ColorUtils.hsvToRgb(this.state.h, this.state.s, this.state.v); }
    getCurrentHex() { const c = this.getCurrentRgb(); return ColorUtils.rgbToHex(c.r, c.g, c.b); }

    drawHueCanvas() {
        const ctx = this.hueCanvas.getContext("2d");
        const inset = HUE_INSET * (this.hueCanvas.width / CONTENT_WIDTH);
        const g = ctx.createLinearGradient(inset, 0, this.hueCanvas.width - inset, 0);
        ["red", "yellow", "lime", "cyan", "blue", "magenta", "red"].forEach((c, i) => g.addColorStop(i / 6, c));
        ctx.fillStyle = g; ctx.fillRect(0, 0, this.hueCanvas.width, this.hueCanvas.height);
    }


    /** Finishes the HEX field: a 3-digit value becomes its 6-digit color, anything incomplete shows the current color again */
    commitHexInput() {
        if (this.closed) return;
        const clean = this.hexInput.value.replace(/[^0-9a-f]/gi, '');
        if (clean.length === 3) {
            const rgb = ColorUtils.hexToRgb("#" + clean);
            this.state = ColorUtils.rgbToHsv(rgb.r, rgb.g, rgb.b);
            this.updateUI();
        } else if (clean.length !== 6) {
            const rgb = this.getCurrentRgb();
            this.hexInput.value = ColorUtils.rgbToHex(rgb.r, rgb.g, rgb.b);
        }
    }
    updateUI(skipInputType = null, notify = true) {
        const ctx = this.svCanvas.getContext("2d"), w = this.svCanvas.width, h = this.svCanvas.height;
        const rgb = ColorUtils.hsvToRgb(this.state.h, 1, 1);
        ctx.fillStyle = `rgb(${rgb.r},${rgb.g},${rgb.b})`; ctx.fillRect(0, 0, w, h);
        const gw = ctx.createLinearGradient(0, 0, w, 0); gw.addColorStop(0, "white"); gw.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = gw; ctx.fillRect(0, 0, w, h);
        const gb = ctx.createLinearGradient(0, 0, 0, h); gb.addColorStop(0, "rgba(0,0,0,0)"); gb.addColorStop(1, "black"); ctx.fillStyle = gb; ctx.fillRect(0, 0, w, h);

        this.svCursor.style.left = (this.state.s * 100) + "%"; this.svCursor.style.top = ((1 - this.state.v) * 100) + "%";
        const pureHue = ColorUtils.hsvToRgb(this.state.h, 1, 1);
        this.hueCursor.style.background = `rgb(${pureHue.r},${pureHue.g},${pureHue.b})`;
        this.svCursor.style.background = `rgb(${this.getCurrentRgb().r},${this.getCurrentRgb().g},${this.getCurrentRgb().b})`;
        this.hueCursor.style.left = `calc(${HUE_INSET}px + (100% - ${HUE_INSET * 2}px) * ${this.state.h})`;

        const curRgb = this.getCurrentRgb();
        const hex = ColorUtils.rgbToHex(curRgb.r, curRgb.g, curRgb.b);

        this.titleDot.style.background = hex;
        if (skipInputType !== 'hex') this.hexInput.value = hex;
        if (skipInputType !== 'rgb') {
            this.rgbInputs.r.value = curRgb.r; this.rgbInputs.g.value = curRgb.g; this.rgbInputs.b.value = curRgb.b;
        }

        // CALLBACK: Pass the color back to whoever called us
        if (notify && this.onColorChange) this.onColorChange(hex);

        // Favorites UI
        this.renderFavorites(hex);
        
        const isFav = FavoritesManager.has(hex);
        this.starBtn.classList.toggle("active", isFav);
        this.starBtn.setAttribute("aria-label", isFav ? "Remove from favorites" : "Add to favorites");
        this.starBtn.title = isFav ? "Remove from favorites" : "Add to favorites";

        if (this.resetBtn) {
            const colorChanged = hex.toLowerCase() !== this.initialColor.toLowerCase();
            const shapeChanged = this.shapeConfig && (this.currentShape !== this.shapeConfig.initialShapes?.[0]);
            const headerChanged = this.shapeConfig && (this.darkerHeader !== (this.shapeConfig.initialDarkerHeader ?? false));
            const effectsChanged = !!this.onEffectChange && Object.keys(this.effectDefs).some(name =>
                JSON.stringify(this.effects[name] ?? null) !== JSON.stringify(this.shapeConfig.initialEffects?.[name] ?? null));

            // The owner knows every item's original (several nodes can start with different colors and shapes);
            // without it, compare with the first item's starting values
            const modified = this.isModified ? !!this.isModified() : !!(colorChanged || shapeChanged || headerChanged || effectsChanged);
            this.resetBtn.classList.toggle("modified", modified);
            this.resetBtn.disabled = !modified;
        }
        
        // Update darker header button title
        if (this.darkerHeaderBtn) {
            this.darkerHeaderBtn.title = this.darkerHeader ? "Darker header: on" : "Darker header: off";
        }
    }

    renderFavorites(currentHex) {
        this.favContainer.innerHTML = "";
        this.moreBtn = null;
        const favs = FavoritesManager.load();
        const current = currentHex.toUpperCase();
        if (favs.length === 0) {
            $el("div", { className: "cp-fav-empty", text: "Star a color to save it here", parent: this.favContainer });
            this.closeFavorites();
            return;
        }

        // One row only: when there are more, the last slot becomes a "more" button
        const overflow = favs.length > FAV_ROW;
        const inline = overflow ? favs.slice(0, FAV_ROW - 1) : favs;
        inline.forEach(c => this.makeFavorite(c, current, this.favContainer, () => this.closeFavorites()));
        if (overflow) {
            // One button opens and closes the list, so both happen on the same spot
            this.moreBtn = $el("button", {
                className: "cp-swatch more",
                attrs: { type: "button" },
                events: { click: () => this.favPopover ? this.closeFavorites() : this.openFavorites() },
                parent: this.favContainer
            });
            this.updateMoreButton(favs.length);
        }
        if (this.favPopover) this.renderFavoritesPopover(current);
    }

    /** A favorite: click picks the color; right-click opens a menu with Remove (Delete/Backspace when focused also removes) */
    makeFavorite(color, current, parent, afterPick = null) {
        const label = color.toUpperCase();
        return $el("button", {
            className: `cp-swatch ${label === current ? "active" : ""}`,
            style: { background: color },
            attrs: { type: "button", title: `${label}\nDrag to reorder, right-click to remove`, "aria-label": `Use ${label}`, "aria-keyshortcuts": "Delete Alt+ArrowLeft Alt+ArrowRight", "data-color": color },
            events: {
                pointerdown: (e) => this.startFavoriteDrag(e, color, e.currentTarget),
                click: () => { this.applyColor(color); afterPick?.(); },
                contextmenu: (e) => { e.preventDefault(); e.stopPropagation(); this.openFavoriteMenu(e, color, e.currentTarget); }
            },
            parent
        });
    }

    /** Favorites are reordered by dragging: the color follows the pointer, the others make room for it,
     *  and dropping saves the new order (Esc or a cancelled pointer puts everything back). */
    startFavoriteDrag(e, color, swatch) {
        if (e.button !== 0 || this.favDrag || swatch.classList.contains("removing")) return;
        const start = { x: e.clientX, y: e.clientY };
        const box = swatch.getBoundingClientRect();
        const grab = { x: e.clientX - box.left, y: e.clientY - box.top };
        const original = FavoritesManager.load();
        let drag = null;
        const place = (x, y) => { drag.ghost.style.left = `${x - grab.x}px`; drag.ghost.style.top = `${y - grab.y}px`; };
        const move = (ev) => {
            if (!drag) {
                if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < DRAG_THRESHOLD) return;
                this.closeMenu();
                drag = this.favDrag = {
                    color, original, finish,
                    ghost: $el("div", { className: "cp-fav-ghost", style: { background: color }, parent: document.body }),
                };
                this.el.classList.add("fav-dragging");
                this.el.querySelectorAll(`.cp-swatch[data-color="${color}"]`).forEach(s => s.classList.add("drag-source"));
            }
            place(ev.clientX, ev.clientY);
            // Held over "…" for a moment: the rest of the list opens, so a color can go there too
            const overMore = this.moreBtn && !this.favPopover && this.isOver(this.moreBtn, ev.clientX, ev.clientY);
            if (overMore && !drag.moreTimer) drag.moreTimer = setTimeout(() => { if (this.favDrag === drag && !this.favPopover) this.openFavorites(); }, 350);
            if (!overMore && drag.moreTimer) { clearTimeout(drag.moreTimer); drag.moreTimer = null; }
            const to = this.favoriteSlotAt(ev.clientX, ev.clientY);
            const favs = FavoritesManager.load(), from = favs.indexOf(color);
            if (to === null || to === from || from < 0) return;
            favs.splice(from, 1);
            favs.splice(to, 0, color);
            FavoritesManager.save(favs);
            this.renderFavoritesMoving();
        };
        const stopListening = () => {
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", up, true);
            window.removeEventListener("pointercancel", cancel, true);
        };
        const up = () => { stopListening(); if (drag) finish(true); };
        const cancel = () => { stopListening(); if (drag) finish(false); };
        function finish(keep, { animate = true } = {}) {
            stopListening();
            if (drag.done) return;
            drag.done = true;
            clearTimeout(drag.moreTimer);
            if (!keep) FavoritesManager.save(drag.original);
            if (this.favDrag === drag) this.favDrag = null;
            this.el?.classList.remove("fav-dragging");
            if (!keep && !this.closed) this.renderFavoritesMoving();
            // The click that ends a drag must not pick the color under the pointer
            const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
            window.addEventListener("click", swallow, { capture: true, once: true });
            setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
            // The color lands in its slot, then the slot shows it again
            const slots = this.closed ? [] : [...this.el.querySelectorAll(`.cp-swatch[data-color="${color}"]`)];
            const land = slots.find(s => s.offsetParent);
            const settle = () => { drag.ghost.remove(); slots.forEach(s => s.classList.remove("drag-source")); };
            if (!animate || !land) { settle(); return; }
            const to = land.getBoundingClientRect();
            const anim = drag.ghost.animate(
                [{ left: drag.ghost.style.left, top: drag.ghost.style.top, transform: "scale(1.15)" },
                 { left: `${to.left}px`, top: `${to.top}px`, transform: "scale(1)" }],
                { duration: FAV_ANIM_MS, easing: "ease-out", fill: "forwards" });
            anim.onfinish = settle;
            setTimeout(settle, FAV_ANIM_MS + 200);
        }
        finish = finish.bind(this);
        window.addEventListener("pointermove", move, true);
        window.addEventListener("pointerup", up, true);
        window.addEventListener("pointercancel", cancel, true);
    }

    isOver(el, x, y) {
        const r = el.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }

    /** The favorite slot (index in the saved order) nearest to the pointer, or null when the pointer is away from the
     *  favorites. Slots come from the grids' own geometry, not the swatches, which may be mid-animation. */
    favoriteSlotAt(x, y) {
        const count = FavoritesManager.load().length;
        const overflow = count > FAV_ROW;
        const step = 22 + 8;
        const grids = [{ el: this.favContainer, first: 0, n: overflow ? FAV_ROW - 1 : count }];
        const rest = this.favPopover?.querySelector(".cp-fav-grid");
        if (rest) grids.push({ el: rest, first: FAV_ROW - 1, n: count - (FAV_ROW - 1) });
        let best = null, bestD = Infinity;
        for (const g of grids) {
            const r = g.el.getBoundingClientRect();
            if (x < r.left - 16 || x > r.right + 16 || y < r.top - 16 || y > r.bottom + 16) continue;
            for (let i = 0; i < g.n; i++) {
                const cx = r.left + (i % FAV_ROW) * step + 11, cy = r.top + Math.floor(i / FAV_ROW) * step + 11;
                const d = Math.hypot(x - cx, y - cy);
                if (d < bestD) { bestD = d; best = g.first + i; }
            }
        }
        return best;
    }

    /** Re-renders the favorites after a reorder; colors that changed place glide there instead of jumping */
    renderFavoritesMoving() {
        const before = new Map([...this.el.querySelectorAll(".cp-swatch[data-color]")].map(s => [s.dataset.color, s.getBoundingClientRect()]));
        this.renderFavorites(this.getCurrentHex());
        const carried = this.favDrag?.color;
        for (const s of this.el.querySelectorAll(".cp-swatch[data-color]")) {
            if (s.dataset.color === carried) s.classList.add("drag-source");
            const b = before.get(s.dataset.color);
            if (!b || !s.offsetParent) continue;
            const a = s.getBoundingClientRect();
            const dx = b.left - a.left, dy = b.top - a.top;
            if (dx || dy) s.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: FAV_ANIM_MS, easing: "ease-out" });
        }
    }

    /** The frontend-style context menu for one favorite, at the pointer and kept inside the window */
    openFavoriteMenu(e, color, swatch) {
        this.closeMenu();
        const label = color.toUpperCase();
        const menu = $el("div", { className: "cp-menu", attrs: { role: "menu", "aria-label": label }, parent: this.el });
        const remove = $el("button", {
            className: "cp-menu-item danger", html: `${ICONS.trash}<span>Remove</span>`,
            attrs: { type: "button", role: "menuitem" },
            events: { click: () => { this.closeMenu(); this.removeFavorite(color, swatch); } },
            parent: menu
        });
        // Opened from the keyboard (menu key / Shift+F10): under the swatch instead of at the pointer
        let { clientX: x, clientY: y } = e;
        if (!x && !y) { const r = swatch.getBoundingClientRect(); x = r.left; y = r.bottom + 4; }
        this.showMenu(menu, swatch, { x, y, anchorClass: "menu-target" });
        remove.focus({ preventScroll: true }); // Enter removes, Esc closes
    }

    /** Places an open menu at (x, y), kept inside the window. With yAbove it opens above its button when there is no room below. */
    showMenu(menu, anchor, { x, y, yAbove = null, anchorClass = "menu-open", keepOnAnchor = false }) {
        // Whole-pixel width (text makes it fractional), so its edges stay crisp and the clamp below is exact
        menu.style.width = `${Math.ceil(menu.getBoundingClientRect().width)}px`;
        const maxX = window.innerWidth - menu.offsetWidth - PANEL_MARGIN, maxY = window.innerHeight - menu.offsetHeight - PANEL_MARGIN;
        if (yAbove !== null && y > maxY) y = yAbove - menu.offsetHeight;
        menu.style.left = `${Math.round(Math.max(PANEL_MARGIN, Math.min(x, maxX)))}px`;
        menu.style.top = `${Math.round(Math.max(PANEL_MARGIN, Math.min(y, maxY)))}px`;
        anchor.classList.add(anchorClass);
        this.menu = { el: menu, anchor, anchorClass, keepOnAnchor };
    }

    closeMenu() {
        this.closeSubMenu();
        if (!this.menu) return;
        const { el, anchor, anchorClass } = this.menu;
        this.menu = null;
        el.querySelector(".cp-rename")?.blur(); // a name being typed is kept
        el.remove();
        anchor.classList.remove(anchorClass);
        if (anchor === this.effectsBtn || anchor === this.presetsBtn) anchor.setAttribute("aria-expanded", "false");
    }

    removeFavorite(color, swatch, { fromKeyboard = false } = {}) {
        if (swatch.classList.contains("removing")) return;
        const same = (c) => c?.toLowerCase() === color.toLowerCase();
        swatch.classList.add("removing");
        let done = false;
        const commit = () => {
            if (done) return;
            done = true;
            const index = FavoritesManager.load().findIndex(same);
            FavoritesManager.remove(color);
            if (this.closed) return;
            this.updateUI(null, false);
            // Removed with the keyboard: move focus to the color that took its place
            if (fromKeyboard) {
                // Row first, then the open list: the same order as the favorites themselves
                const swatches = [this.favContainer, this.favPopover].flatMap(s => s ? [...s.querySelectorAll(".cp-swatch:not(.more)")] : []);
                (swatches[Math.min(index, swatches.length - 1)] ?? this.moreBtn)?.focus();
            }
        };
        swatch.addEventListener("animationend", commit, { once: true });
        setTimeout(commit, 300);
    }

    /** "…" while the list is closed, "^" while it's open: the same button, so it never moves */
    updateMoreButton(count = FavoritesManager.load().length) {
        if (!this.moreBtn) return;
        const open = !!this.favPopover;
        this.moreBtn.innerHTML = open ? ICONS.collapse : ICONS.more;
        this.moreBtn.title = open ? "Show less" : `All favorites (${count})`;
        this.moreBtn.setAttribute("aria-label", open ? "Show less" : `Show all ${count} favorites`);
        this.moreBtn.setAttribute("aria-expanded", String(open));
    }

    /** How far open an overlay is right now, 0..1 (mid-animation too) */
    popoverOpenness(popover) {
        const anim = popover.getAnimations().find(a => a.animationName === "cp-unfold" || a.animationName === "cp-fold");
        const progress = anim?.effect?.getComputedTiming().progress;
        if (progress !== null && progress !== undefined) return Math.min(1, Math.max(0, progress));
        return popover.classList.contains("closing") ? 0 : 1;
    }

    /** The rest of the favorites unfold below the row. The overlay's top is a frame around the real row,
     *  where "…" turns into "^", so the list opens and closes from the same spot. */
    openFavorites() {
        if (this.favPopover) return;
        // Reopened while still folding: carry on from where it is instead of jumping back to the start
        let from = 0;
        this.el.querySelectorAll(".cp-fav-popover.closing").forEach(p => { from = Math.max(from, this.popoverOpenness(p)); p.remove(); });
        this.favPopover = $el("div", {
            className: "cp-fav-popover",
            attrs: { role: "dialog", "aria-label": "Favorites" },
            style: {
                top: `${this.favContainer.offsetTop - FAV_POPOVER_INSET}px`, left: `${this.favContainer.offsetLeft - FAV_POPOVER_INSET}px`,
                animationDelay: `${-from * FAV_ANIM_MS}ms`
            },
            parent: this.el
        });
        this.renderFavoritesPopover(this.getCurrentHex().toUpperCase());
        this.updateMoreButton();
        // With many colors the overlay reaches past the panel's bottom: where that would leave the window, the panel
        // moves up just enough, so every color stays on screen
        const overflow = Math.ceil(this.favPopover.getBoundingClientRect().bottom) + PANEL_MARGIN - window.innerHeight;
        if (overflow > 0) this.placePanel(this.position.left, this.position.top - overflow);
    }

    renderFavoritesPopover(current) {
        const favs = FavoritesManager.load();
        // Keep focus on the same color when the content is rebuilt, e.g. after a removal
        const focused = document.activeElement;
        const focusKey = this.favPopover.contains(focused) ? focused.dataset.color : null;
        this.favPopover.innerHTML = "";
        const rest = $el("div", { className: "cp-fav-popover-rest", parent: this.favPopover });
        const grid = $el("div", { className: "cp-fav-grid", parent: rest });
        favs.slice(FAV_ROW - 1).forEach(c => this.makeFavorite(c, current, grid, () => this.closeFavorites()));
        if (focusKey) grid.querySelector(`.cp-swatch[data-color="${focusKey}"]`)?.focus();
        // Everything fits in the row again: fold back
        if (favs.length <= FAV_ROW) this.closeFavorites();
    }

    closeFavorites({ animate = true } = {}) {
        const popover = this.favPopover;
        if (!popover) return;
        if (this.menu && popover.contains(this.menu.anchor)) this.closeMenu();
        const from = this.popoverOpenness(popover);
        this.favPopover = null;
        this.updateMoreButton();
        if (popover.contains(document.activeElement)) this.moreBtn?.focus();
        if (!animate) { popover.remove(); return; }
        // Fold back into the row from wherever it is (it may still be unfolding), then go
        popover.classList.add("closing");
        popover.style.animationDelay = `${-(1 - from) * FAV_ANIM_MS}ms`;
        const done = () => popover.remove();
        popover.addEventListener("animationend", done, { once: true });
        setTimeout(done, from * FAV_ANIM_MS + 250);
    }

    oldestFavoriteElement() {
        if (this.favPopover) return [...this.favPopover.querySelectorAll(".cp-swatch:not(.more)")].pop();
        return this.moreBtn ?? [...this.favContainer.querySelectorAll(".cp-swatch")].pop();
    }

    setShape(shapeValue) {
        if (!this.shapeConfig) return;
        this.currentShape = shapeValue;
        this.updateShapeButtons();

        // Apply shape to nodes
        if (this.shapeConfig.onShapeChange) {
            this.shapeConfig.onShapeChange(shapeValue);
        }

        // Update UI to reflect changes (e.g., Reset button state) without re-applying the color
        this.updateUI(null, false);
    }

    updateShapeButtons() {
        if (!this.shapeButtons) return;
        Object.entries(this.shapeButtons).forEach(([val, btn]) => {
            const btnShapeVal = val === "null" ? null : parseInt(val);
            btn.classList.toggle("active", btnShapeVal === this.currentShape);
            btn.setAttribute("aria-pressed", String(btnShapeVal === this.currentShape));
        });
    }

    setDarkerHeaderButton(isDarker) {
        this.darkerHeader = isDarker;
        if (this.darkerHeaderBtn) {
            this.darkerHeaderBtn.classList.toggle("active", isDarker);
            this.darkerHeaderBtn.setAttribute("title", isDarker ? "Darker header: on" : "Darker header: off");
            this.darkerHeaderBtn.setAttribute("aria-pressed", String(isDarker));
        }
    }

    toggleDarkerHeader() {
        this.setDarkerHeaderButton(!this.darkerHeader);

        if (this.onHeaderStyleChange) {
            this.onHeaderStyleChange(this.darkerHeader, this.getCurrentHex());
        }
        this.updateUI(null, false); // refresh the Reset indicator
    }

    /** The Effects button's tooltip lists the effects that are on (the button itself only lights up while its menu is open) */
    updateEffectsButton() {
        const btn = this.effectsBtn;
        if (!btn) return;
        const on = Object.keys(this.effectDefs).filter(name => this.effects[name]);
        btn.title = btn.disabled ? "Effects need Nodes 2.0" : on.length ? `Effects: ${on.map(name => this.effectDefs[name].label).join(", ")}` : "Effects";
    }

    /** A second click on the Effects button closes its menu */
    toggleEffectsMenu(e) {
        if (this.menu?.anchor === this.effectsBtn) { this.closeMenu(); return; }
        this.closeMenu();
        const menu = $el("div", { className: "cp-menu effects", attrs: { role: "menu", "aria-label": "Effects" }, parent: this.el });
        this.showMenu(menu, this.effectsBtn, { x: 0, y: 0, keepOnAnchor: true });
        this.effectsBtn.setAttribute("aria-expanded", "true");
        this.renderEffectsMenu();
        // Opened from the keyboard (Enter/Space): focus goes into the menu, Up/Down move, Esc comes back
        if (e?.detail === 0) menu.querySelector(".cp-menu-item")?.focus({ preventScroll: true });
    }

    /** Fills the Effects menu from the current values and places it beside the panel, so it covers nothing in it */
    renderEffectsMenu() {
        const menu = this.menu?.el;
        if (!menu) return;
        const focused = document.activeElement?.closest?.("[data-effect]")?.dataset.effect;
        menu.replaceChildren();
        Object.entries(this.effectDefs).forEach(([name, def]) => {
            const value = this.effects[name];
            $el("button", {
                className: "cp-menu-item", html: `${ICONS[name] ?? ICONS.effects}<span>${def.label}</span>${ICONS.check}`,
                attrs: { type: "button", role: "menuitemcheckbox", "aria-checked": String(!!value), "data-effect": name },
                // The menu stays open, so effects can be tried one after another
                events: { click: () => this.toggleEffect(name) },
                parent: menu
            });
            if (!value || !def.settings) return;
            Object.entries(def.settings).forEach(([key, setting]) => this.makeSetting(menu, name, key, setting, value[key]));
        });
        if (focused) menu.querySelector(`.cp-menu-item[data-effect="${focused}"]:not([data-setting])`)?.focus({ preventScroll: true });
        this.placeBeside(menu, this.effectsBtn);
    }

    /** Right of the panel (left of it when the window ends there), the menu's first row level with its button */
    placeBeside(menu, button) {
        const panel = this.el.getBoundingClientRect(), btn = button.getBoundingClientRect();
        const w = menu.offsetWidth, h = menu.offsetHeight;
        const right = panel.right + MENU_GAP, left = panel.left - MENU_GAP - w;
        const x = right + w <= window.innerWidth - PANEL_MARGIN || left < PANEL_MARGIN ? right : left;
        const y = btn.top - (menu.offsetHeight - menu.clientHeight) / 2 - 4; // border + padding above the first item
        menu.style.left = `${Math.round(Math.max(PANEL_MARGIN, Math.min(x, window.innerWidth - w - PANEL_MARGIN)))}px`;
        menu.style.top = `${Math.round(Math.max(PANEL_MARGIN, Math.min(y, window.innerHeight - h - PANEL_MARGIN)))}px`;
    }

    // ------------------------------------------------------------------------
    // Presets
    // ------------------------------------------------------------------------

    /** A second click on the Presets button closes its menu */
    togglePresetsMenu(e) {
        if (this.menu?.anchor === this.presetsBtn) { this.closeMenu(); return; }
        this.closeMenu();
        const menu = $el("div", { className: "cp-menu presets", attrs: { role: "menu", "aria-label": "Presets" }, parent: this.el });
        this.showMenu(menu, this.presetsBtn, { x: 0, y: 0, keepOnAnchor: true });
        this.presetsBtn.setAttribute("aria-expanded", "true");
        this.renderPresetsMenu();
        if (e?.detail === 0) menu.querySelector(".cp-menu-item")?.focus({ preventScroll: true });
    }

    /** The small node a preset row starts with: the preset's header and body colors, in its shape */
    presetChip(preset) {
        const { header, body } = this.presetConfig.chip(preset);
        const shape = { 1: "box", 4: "card" }[preset.shape] ?? "";
        const chip = $el("span", { className: `cp-preset-chip ${shape}` });
        chip.style.setProperty("--cp-chip-h", header);
        chip.style.setProperty("--cp-chip-b", body);
        return chip;
    }

    /**
     * One row per preset (click puts it on the nodes and the menu stays open, so presets can be tried one after
     * another; right-click for default, rename, update and remove), then "Save as preset"
     */
    renderPresetsMenu({ renameId = null } = {}) {
        const menu = this.menu?.anchor === this.presetsBtn ? this.menu.el : null;
        if (!menu) return;
        const focusedId = document.activeElement?.closest?.("[data-preset]")?.dataset.preset;
        const scroll = menu.querySelector(".cp-preset-list")?.scrollTop ?? 0;
        menu.replaceChildren();
        const presets = this.presetConfig.list(), defaultId = this.presetConfig.defaultId();
        if (presets.length) {
            const list = $el("div", { className: "cp-preset-list", parent: menu });
            presets.forEach(preset => {
                const row = $el("button", {
                    className: "cp-menu-item cp-preset",
                    attrs: { type: "button", role: "menuitem", "data-preset": preset.id, title: `${preset.name}\nRight-click for more` },
                    events: {
                        click: () => this.applyPreset(preset),
                        contextmenu: (e) => { e.preventDefault(); e.stopPropagation(); this.openPresetMenu(e, preset, row); }
                    },
                    parent: list
                });
                row.append(this.presetChip(preset));
                $el("span", { className: "cp-preset-name", text: preset.name, parent: row });
                if (preset.id === defaultId) $el("span", { className: "cp-preset-tag", text: "Default", parent: row });
            });
            list.scrollTop = scroll;
            $el("div", { className: "cp-menu-sep", attrs: { role: "separator" }, parent: menu });
        } else {
            $el("div", { className: "cp-menu-empty", text: "No presets yet", parent: menu });
        }
        $el("button", {
            className: "cp-menu-item", html: `${ICONS.plus}<span>Save as preset</span>`,
            attrs: { type: "button", role: "menuitem", "data-action": "save" },
            events: { click: () => this.savePreset() },
            parent: menu
        });
        this.placeBeside(menu, this.presetsBtn);
        if (renameId) this.startRename(renameId);
        else if (focusedId) menu.querySelector(`[data-preset="${focusedId}"]`)?.focus({ preventScroll: true });
    }

    /** Puts a preset on the nodes; the picker then shows what they look like */
    applyPreset(preset) {
        const look = this.presetConfig.apply(preset);
        const rgb = ColorUtils.hexToRgb(look.hex);
        this.state = ColorUtils.rgbToHsv(rgb.r, rgb.g, rgb.b);
        this.currentShape = look.shape ?? null;
        this.updateShapeButtons();
        this.setDarkerHeaderButton(!!look.darkerHeader);
        if (this.onEffectChange) {
            this.effects = { ...look.effects };
            this.updateEffectsButton();
        }
        this.updateUI(null, false); // only show it: the nodes already have it
    }

    /** Saves the nodes' look as a new preset, its name ready to type over */
    savePreset() {
        const preset = this.presetConfig.save();
        this.renderPresetsMenu({ renameId: preset.id });
    }

    /** The frontend-style context menu for one preset, at the pointer */
    openPresetMenu(e, preset, row) {
        this.closeSubMenu();
        const isDefault = this.presetConfig.defaultId() === preset.id;
        const menu = $el("div", { className: "cp-menu", attrs: { role: "menu", "aria-label": preset.name }, parent: this.el });
        const item = (icon, label, action, className = "") => $el("button", {
            className: `cp-menu-item ${className}`, html: `${icon}<span>${label}</span>`,
            attrs: { type: "button", role: "menuitem" },
            events: { click: () => { this.closeSubMenu(); action(); } },
            parent: menu
        });
        const first = isDefault
            ? item(ICONS.pinOff, "Unset default", () => { this.presetConfig.setDefault(null); this.renderPresetsMenu(); })
            : item(ICONS.pin, "Set as default", () => { this.presetConfig.setDefault(preset.id); this.renderPresetsMenu(); });
        item(ICONS.rename, "Rename", () => this.startRename(preset.id));
        item(ICONS.update, "Update to current", () => { this.presetConfig.update(preset.id); this.renderPresetsMenu(); });
        $el("div", { className: "cp-menu-sep", attrs: { role: "separator" }, parent: menu });
        item(ICONS.trash, "Remove", () => { this.presetConfig.remove(preset.id); this.renderPresetsMenu(); }, "danger");

        // Opened from the keyboard (menu key / Shift+F10): under the row instead of at the pointer
        let { clientX: x, clientY: y } = e;
        if (!x && !y) { const r = row.getBoundingClientRect(); x = r.left + 12; y = r.bottom + 4; }
        menu.style.width = `${Math.ceil(menu.getBoundingClientRect().width)}px`;
        const maxX = window.innerWidth - menu.offsetWidth - PANEL_MARGIN, maxY = window.innerHeight - menu.offsetHeight - PANEL_MARGIN;
        menu.style.left = `${Math.round(Math.max(PANEL_MARGIN, Math.min(x, maxX)))}px`;
        menu.style.top = `${Math.round(Math.max(PANEL_MARGIN, Math.min(y, maxY)))}px`;
        row.classList.add("menu-target");
        this.subMenu = { el: menu, anchor: row };
        first.focus({ preventScroll: true });
    }

    closeSubMenu() {
        if (!this.subMenu) return;
        const { el, anchor } = this.subMenu;
        this.subMenu = null;
        el.remove();
        anchor.classList.remove("menu-target");
    }

    /** The preset's name becomes a text field in its row: Enter or a click elsewhere keeps it, Esc goes back */
    startRename(id) {
        const menu = this.menu?.anchor === this.presetsBtn ? this.menu.el : null;
        const row = menu?.querySelector(`[data-preset="${id}"]`);
        const preset = this.presetConfig.list().find(p => p.id === id);
        if (!row || !preset) return;
        const editing = $el("div", { className: "cp-menu-item cp-preset renaming", attrs: { "data-preset": id } });
        editing.append(this.presetChip(preset));
        const input = $el("input", {
            className: "cp-rename",
            attrs: { type: "text", maxlength: 40, spellcheck: "false", "aria-label": "Preset name" },
            parent: editing
        });
        input.value = preset.name;
        row.replaceWith(editing);
        let done = false;
        const finish = (keep) => {
            if (done) return;
            done = true;
            const name = input.value.trim();
            if (keep && name && name !== preset.name) this.presetConfig.rename(id, name);
            if (this.closed) return;
            this.renderPresetsMenu();
            this.menu?.el.querySelector(`[data-preset="${id}"]`)?.focus({ preventScroll: true });
        };
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                finish(e.key === "Enter");
            }
        });
        input.addEventListener("blur", () => finish(true));
        input.focus({ preventScroll: true });
        input.select();
    }

    /** One setting of an effect: a slider that only stops on the setting's fixed steps, with a dot per step, or an on/off row */
    makeSetting(menu, name, key, setting, value) {
        if (setting.type === "toggle") return this.makeToggleSetting(menu, name, key, setting, value);
        const steps = setting.values;
        const row = $el("label", { className: "cp-setting", attrs: { "data-effect": name, "data-setting": key }, parent: menu });
        $el("span", { className: "cp-setting-label", text: setting.label, parent: row });
        const slider = $el("div", { className: `cp-slider ${setting.centered ? "centered" : ""}`, parent: row });
        const track = $el("div", { className: "cp-slider-track", parent: slider });
        const stops = steps.map((_, i) => $el("span", { className: "cp-slider-stop", style: { left: `${6 + Math.round(60 * i / (steps.length - 1))}px` }, parent: track }));
        const input = $el("input", {
            className: "cp-range",
            attrs: { type: "range", min: 0, max: steps.length - 1, step: 1, "aria-label": `${this.effectDefs[name].label} ${setting.label.toLowerCase()}` },
            parent: slider
        });
        const out = $el("span", { className: "cp-setting-value", parent: row });
        // A centered slider fills from its middle step (the default) to the thumb, either way
        const from = setting.centered ? steps.indexOf(setting.default) : 0;
        const show = (i) => {
            const [lo, hi] = [Math.min(from, i), Math.max(from, i)].map(j => j / (steps.length - 1));
            slider.style.setProperty("--p", String(i / (steps.length - 1)));
            slider.style.setProperty("--lo", String(lo));
            slider.style.setProperty("--hi", String(hi));
            stops.forEach((stop, j) => stop.classList.toggle("filled", j >= Math.min(from, i) && j <= Math.max(from, i)));
            out.textContent = setting.format ? setting.format(steps[i]) : `${steps[i]}${setting.unit ?? ""}`;
            input.setAttribute("aria-valuetext", out.textContent);
        };
        const index = steps.includes(value) ? steps.indexOf(value) : Math.max(0, steps.indexOf(setting.default));
        input.value = String(index);
        show(index);
        input.addEventListener("input", () => {
            const i = Number(input.value);
            show(i);
            this.effects[name] = { ...this.effects[name], [key]: steps[i] };
            this.onEffectChange?.(name, this.effects[name]);
            this.updateUI(null, false); // refresh the Reset indicator
        });
    }

    /** An on/off setting, shown like the effect rows above it: the whole row toggles it, a check when it's on */
    makeToggleSetting(menu, name, key, setting, value) {
        const row = $el("button", {
            className: "cp-menu-item cp-setting-toggle", html: `<span class="cp-setting-label">${setting.label}</span>${ICONS.check}`,
            attrs: {
                type: "button", role: "menuitemcheckbox", "aria-checked": String(!!value), "data-effect": name, "data-setting": key,
                "aria-label": `${this.effectDefs[name].label} ${setting.label.toLowerCase()}`
            },
            parent: menu
        });
        row.addEventListener("click", () => {
            const on = !this.effects[name]?.[key];
            row.setAttribute("aria-checked", String(on));
            this.effects[name] = { ...this.effects[name], [key]: on };
            this.onEffectChange?.(name, this.effects[name]);
            this.updateUI(null, false); // refresh the Reset indicator
        });
    }

    toggleEffect(name) {
        // Turned on, an effect with settings starts from the owner's last kept ones
        this.effects[name] = this.effects[name] ? null : (this.shapeConfig.effectStartValue?.(name) ?? true);
        this.onEffectChange?.(name, this.effects[name]);
        this.updateEffectsButton();
        if (this.menu?.anchor === this.effectsBtn) this.renderEffectsMenu();
        this.updateUI(null, false); // refresh the Reset indicator
    }

    cancel() {
        if (this.onCancel) {
            this.onCancel();
        } else if (this.onColorChange) {
            this.onColorChange(this.initialColor);
        }
        this.close("cancel");
    }

    close(reason = "done") {
        if (this.closed) return;
        this.closed = true;
        this.favDrag?.finish(false, { animate: false });
        this.closeMenu();
        LovelyColorPicker.isOpen = false;
        document.body.classList.remove("cp-picker-open");
        if (this.clickOutsideHandler) {
            document.removeEventListener("pointerdown", this.clickOutsideHandler, { capture: true });
            this.clickOutsideHandler = null;
        }
        if (this.keyHandler) window.removeEventListener("keydown", this.keyHandler, { capture: true });
        if (this.dropHandler) window.removeEventListener("drop", this.dropHandler, { capture: true });
        if (this.resizeHandler) window.removeEventListener("resize", this.resizeHandler);
        if (this.el?.parentNode) this.el.parentNode.removeChild(this.el);
        this.canvas?.emitAfterChange?.();
        this.onClose?.(reason);
    }
}
