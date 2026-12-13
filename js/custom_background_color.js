// js/custom_background_color.js
import { app } from "../../scripts/app.js";
import { LovelyColorPicker } from "./lovely_color_picker.js";
import { EFFECTS, EFFECT_NAMES, getEffect, setEffect, sameEffectValue, defaultEffectValue, normalizeEffectValue, effectsSupported, refreshNodeEffects } from "./node_effects.js";
import { Presets, captureStyle, applyStyle, applyDefaultPreset } from "./node_presets.js";

// ============================================================================
// CONSTANTS
// ============================================================================
const FALLBACK_NODE_COLOR = "#353535";
const FALLBACK_GROUP_COLOR = "#3f789e";
const HEADER_DARKEN_AMOUNT = 0.25; // 25% darker
const SETTINGS_KEY = "ComfyUI_CustomColorNode_Settings";
const COMMAND_ID = "customColor"; // same id as before 1.4.0, so users' custom keybindings keep working

// ============================================================================
// SETTINGS MANAGER
// ============================================================================
const Settings = {
    _cache: null,
    load() {
        if (!this._cache) {
            try { this._cache = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; }
            catch { this._cache = {}; }
        }
        return this._cache;
    },
    save() {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(this._cache));
    },
    // On until the user turns it off once: a header in the body's own color reads as a bug (issue #12)
    get darkerHeader() {
        return this.load().darkerHeader ?? true;
    },
    set darkerHeader(value) {
        this.load().darkerHeader = value;
        this.save();
    },
    /** Last kept settings of an effect (e.g. the outline width), so the next node starts with them */
    effectValue(name) {
        return this.load().effects?.[name] ?? null;
    },
    setEffectValue(name, value) {
        const cache = this.load();
        cache.effects = { ...cache.effects, [name]: value };
        this.save();
    }
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Darken a hex color by a percentage and increase saturation
 */
function darkenColor(hex, amount) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const num = parseInt(hex, 16);
    let r = (num >> 16) & 255;
    let g = (num >> 8) & 255;
    let b = num & 255;

    // Convert to HSV
    r /= 255, g /= 255, b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = (max === 0 ? 0 : d / max), v = max;
    if (max !== min) {
        h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6;
    }

    // Darken (reduce V) and increase saturation
    v *= (1 - amount);
    s = Math.min(1, s * 1.15); // Increase saturation by 15%

    // Convert back to RGB
    const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    const [rOut, gOut, bOut] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6] || [0, 0, 0];

    const rInt = Math.round(rOut * 255);
    const gInt = Math.round(gOut * 255);
    const bInt = Math.round(bOut * 255);
    return "#" + ((1 << 24) + (rInt << 16) + (gInt << 8) + bInt).toString(16).slice(1);
}

/** "#533", "#553333" and "#553333ff" -> "#553333"; anything else -> null */
function toHex6(value) {
    if (typeof value !== "string") return null;
    let hex = value.trim().replace(/^#/, "");
    if (/^[0-9a-f]{8}$/i.test(hex)) hex = hex.slice(0, 6); // drop alpha
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split("").map(c => c + c).join("");
    return /^[0-9a-f]{6}$/i.test(hex) ? "#" + hex.toLowerCase() : null;
}

// Prefer the global classes; fall back to duck typing in case a future frontend stops exposing them
const isNode = (item) => window.LGraphNode
    ? item instanceof window.LGraphNode
    : !!item && Array.isArray(item.inputs) && Array.isArray(item.outputs) && "type" in item;
const isGroup = (item) => window.LGraphGroup
    ? item instanceof window.LGraphGroup
    : !!item && typeof item.recomputeInsideNodes === "function";

/** All selected canvas items. Uses `selectedItems` (the old `selected_nodes` is deprecated). */
function getSelectedItems(canvas) {
    if (canvas?.selectedItems) return [...canvas.selectedItems];
    return Object.values(canvas?.selected_nodes ?? {});
}

const getSelectedNodes = (canvas) => getSelectedItems(canvas).filter(isNode);
const getSelectedGroups = (canvas) => getSelectedItems(canvas).filter(isGroup);

/** Puts the item the user right-clicked first, so the picker starts from its color */
const clickedFirst = (item, selected) =>
    selected.includes(item) ? [item, ...selected.filter(other => other !== item)] : [item];

/** The color the node is drawn with right now, as HEX. */
function currentNodeColor(node) {
    const candidates = [node.bgcolor, node.constructor?.bgcolor, window.LiteGraph?.NODE_DEFAULT_BGCOLOR];
    for (const color of candidates) {
        const hex = toHex6(color);
        if (hex) return hex;
    }
    return FALLBACK_NODE_COLOR;
}

function currentGroupColor(group) {
    return toHex6(group.color) ?? toHex6(window.LGraphCanvas?.node_colors?.pale_blue?.groupcolor) ?? FALLBACK_GROUP_COLOR;
}

/** true/false when the node's header clearly is / isn't the darker version of its body; null when unknown */
function hasDarkerHeader(node) {
    const body = toHex6(node.bgcolor);
    const header = toHex6(node.color);
    if (!body || !header) return null;
    if (header === toHex6(darkenColor(body, HEADER_DARKEN_AMOUNT))) return true;
    if (header === body) return false;
    return null;
}

function redraw(canvas) {
    canvas?.setDirty?.(true, true);
    refreshNodeEffects(); // a newly colored node may need readable text
}

/** The picker's title: the node or group name for one, a count for several ("3 nodes", "2 nodes, 1 group") */
function selectionTitle(nodes, groups) {
    if (nodes.length === 1 && groups.length === 0) return nodes[0].getTitle?.() || nodes[0].title || nodes[0].type || "Node";
    if (groups.length === 1 && nodes.length === 0) return groups[0].title || "Group";
    const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
    return [nodes.length && count(nodes.length, "node"), groups.length && count(groups.length, "group")].filter(Boolean).join(", ");
}

function openPicker(options) {
    try {
        new LovelyColorPicker(options);
    } catch (e) {
        console.error("[LovelyBBQ] Error opening Color Picker:", e);
    }
}

// ============================================================================
// PICKERS
// ============================================================================

/**
 * Opens the color picker for one or more nodes (color, header style and shape).
 * Groups selected together with the nodes get the same color.
 */
function openNodeColorPicker(nodes, canvas = app.canvas, groups = []) {
    if (LovelyColorPicker.isOpen || nodes.length === 0) return;

    // The toggle shows what the node really has; for uncolored nodes it uses the last saved choice
    const initialDarker = hasDarkerHeader(nodes[0]) ?? Settings.darkerHeader;
    let darkerHeaderEnabled = initialDarker;
    let pickedHex = null;        // color picked in this session, null until the user picks one
    let headerToggled = false;   // the user clicked the darker header button in this session
    let cancelled = false;

    // Node color, bgcolor and shape are accessor properties in the new frontend,
    // so restore them by assignment (`delete` does nothing on them).
    const originals = nodes.map(node => ({
        node,
        bgcolor: node.bgcolor,
        color: node.color,
        shape: node.shape,
        effects: Object.fromEntries(EFFECT_NAMES.map(name => [name, getEffect(node, name)])),
    }));
    const effectsChanged = ({ node, effects }) => EFFECT_NAMES.some(name => !sameEffectValue(getEffect(node, name), effects[name]));
    const touchedEffects = new Set(); // effects changed in this session
    const groupOriginals = groups.map(group => ({ group, color: group.color }));

    const applyColor = (hex) => {
        pickedHex = hex;
        const header = darkerHeaderEnabled ? darkenColor(hex, HEADER_DARKEN_AMOUNT) : hex;
        nodes.forEach(node => {
            node.bgcolor = hex;
            node.color = header;
        });
        groups.forEach(group => {
            group.color = hex;
        });
        redraw(canvas);
    };

    // The header each node goes back to when the darker header is turned off: the one it came with, or the one a
    // preset gave it in this session
    const headerBase = new Map(nodes.map(node => [node, node.color]));
    let baseDarker = initialDarker;

    // Only the header changes: every node keeps its own body color
    const applyHeaderOnly = () => {
        nodes.forEach(node => {
            const color = headerBase.get(node);
            if (darkerHeaderEnabled) node.color = darkenColor(currentNodeColor(node), HEADER_DARKEN_AMOUNT);
            else node.color = baseDarker ? (node.bgcolor ?? color) : color;
        });
        redraw(canvas);
    };

    const restore = () => {
        originals.forEach(({ node, bgcolor, color, shape, effects }) => {
            node.bgcolor = bgcolor;
            node.color = color;
            node.shape = shape;
            EFFECT_NAMES.forEach(name => setEffect(node, name, effects[name]));
        });
        groupOriginals.forEach(({ group, color }) => {
            group.color = color;
        });
        darkerHeaderEnabled = initialDarker;
        nodes.forEach(node => headerBase.set(node, node.color));
        baseDarker = initialDarker;
        pickedHex = null;
        headerToggled = false;
        redraw(canvas);
    };

    openPicker({
        canvas,
        color: currentNodeColor(nodes[0]),
        title: selectionTitle(nodes, groups),
        onChange: applyColor,
        onCancel: () => {
            cancelled = true;
            restore();
        },
        onReset: restore,
        onClose: (reason) => {
            // Remember the header style only when the session is kept (not Cancel/Esc, not undone with Ctrl+Z)
            if (!cancelled && reason !== "undo" && headerToggled) Settings.darkerHeader = darkerHeaderEnabled;
            // Same for effect settings: what was kept becomes the start for the next node
            if (!cancelled && reason !== "undo") touchedEffects.forEach(name => {
                const value = getEffect(nodes[0], name);
                if (value && typeof value === "object") Settings.setEffectValue(name, value);
            });
        },
        // Reset is available while any node or group differs from how it started
        isModified: () =>
            originals.some((o) => o.node.bgcolor !== o.bgcolor || o.node.color !== o.color || o.node.shape !== o.shape || effectsChanged(o))
            || groupOriginals.some(({ group, color }) => group.color !== color),
        shapeConfig: {
            initialShapes: nodes.map(node => node.shape ?? null),
            initialDarkerHeader: initialDarker,
            onShapeChange: (shapeValue) => {
                nodes.forEach(node => {
                    node.shape = shapeValue ?? undefined;
                });
                redraw(canvas);
            },
            onHeaderStyleChange: (isDarker) => {
                darkerHeaderEnabled = isDarker;
                headerToggled = true;
                if (pickedHex) applyColor(pickedHex);
                else applyHeaderOnly();
            },
            // Effects (Nodes 2.0 only); the menu shows the first node's effects and sets them on all of them.
            // A value is null (off), true (on) or the effect's settings.
            effectDefs: EFFECTS,
            initialEffects: originals[0].effects,
            effectsSupported: effectsSupported(),
            // Turned on, an effect with settings starts from the last kept ones
            effectStartValue: (name) => normalizeEffectValue(name, Settings.effectValue(name)) ?? defaultEffectValue(name),
            onEffectChange: (name, value) => {
                touchedEffects.add(name);
                nodes.forEach(node => setEffect(node, name, value));
                redraw(canvas);
            },
            // Presets are saved from the first node and put on all of them (and on the groups, when they have a color)
            presets: {
                list: () => Presets.list(),
                defaultId: () => Presets.defaultId(),
                save: () => Presets.add(Presets.nextName(), captureStyle(nodes[0])),
                update: (id) => Presets.update(id, captureStyle(nodes[0])),
                rename: (id, name) => Presets.update(id, { name }),
                remove: (id) => Presets.remove(id),
                setDefault: (id) => Presets.setDefault(id),
                apply: (preset) => {
                    nodes.forEach(node => applyStyle(node, preset));
                    if (preset.bgcolor) groups.forEach(group => { group.color = toHex6(preset.bgcolor) ?? preset.bgcolor; });
                    darkerHeaderEnabled = hasDarkerHeader(nodes[0]) ?? false;
                    nodes.forEach(node => headerBase.set(node, node.color));
                    baseDarker = darkerHeaderEnabled;
                    pickedHex = toHex6(preset.bgcolor);
                    redraw(canvas);
                    return {
                        hex: currentNodeColor(nodes[0]),
                        darkerHeader: darkerHeaderEnabled,
                        shape: preset.shape,
                        effects: Object.fromEntries(EFFECT_NAMES.map(name => [name, getEffect(nodes[0], name)])),
                    };
                },
                // Colors for the preset's small node; a preset without colors shows the theme's
                chip: (preset) => {
                    const body = preset.bgcolor ?? window.LiteGraph?.NODE_DEFAULT_BGCOLOR ?? FALLBACK_NODE_COLOR;
                    return { body, header: preset.color ?? (preset.bgcolor ? body : window.LiteGraph?.NODE_DEFAULT_COLOR ?? body) };
                },
            }
        }
    });
}

/** Puts a preset on nodes from the right-click menu, as one undo step */
function applyPresetToNodes(nodes, preset, canvas = app.canvas) {
    canvas?.emitBeforeChange?.();
    try {
        nodes.forEach(node => applyStyle(node, preset));
    } finally {
        canvas?.emitAfterChange?.();
    }
    redraw(canvas);
}

/**
 * Opens the color picker for one or more groups
 */
function openGroupColorPicker(groups, canvas = app.canvas) {
    if (LovelyColorPicker.isOpen || groups.length === 0) return;

    const originals = groups.map(group => ({ group, color: group.color }));

    const restore = () => {
        originals.forEach(({ group, color }) => {
            group.color = color;
        });
        redraw(canvas);
    };

    openPicker({
        canvas,
        color: currentGroupColor(groups[0]),
        title: selectionTitle([], groups),
        onChange: (hex) => {
            groups.forEach(group => {
                group.color = hex;
            });
            redraw(canvas);
        },
        onCancel: restore,
        onReset: restore,
        isModified: () => originals.some(({ group, color }) => group.color !== color),
    });
}

/**
 * Opens the picker for the current selection: nodes (plus any selected groups), otherwise groups
 */
function openForSelection() {
    const canvas = app.canvas;
    const nodes = getSelectedNodes(canvas);
    const groups = getSelectedGroups(canvas);
    if (nodes.length > 0) {
        openNodeColorPicker(nodes, canvas, groups);
        return;
    }
    if (groups.length > 0) {
        openGroupColorPicker(groups, canvas);
    }
}

// ============================================================================
// EXTENSION REGISTRATION
// ============================================================================

app.registerExtension({
    name: "Comfy.LovelyBBQ.ContextMenu",

    // A new node starts with the default preset, if one is set (see applyDefaultPreset)
    nodeCreated(node) {
        applyDefaultPreset(node, { configuringGraph: !!app.configuringGraph });
    },

    // Node right-click menu
    getNodeMenuItems(node) {
        const canvas = app.canvas;
        const nodes = clickedFirst(node, getSelectedNodes(canvas));
        const presets = Presets.list();

        return [
            null, // separator
            {
                content: nodes.length > 1 ? `Custom Node Color (${nodes.length})` : "Custom Node Color",
                callback: () => openNodeColorPicker(nodes, canvas)
            },
            // Saved presets, one click away
            ...(presets.length ? [{
                content: "Apply Preset",
                has_submenu: true,
                submenu: {
                    options: presets.map(preset => ({
                        content: preset.name,
                        callback: () => applyPresetToNodes(nodes, preset, canvas)
                    }))
                }
            }] : [])
        ];
    },

    // Canvas right-click menu: shown when right-clicking a group (classic canvas renderer)
    getCanvasMenuItems(canvas) {
        const [x, y] = canvas?.graph_mouse ?? [];
        const group = canvas?.graph?.getGroupOnPos?.(x, y);
        if (!group) return [];

        const groups = clickedFirst(group, getSelectedGroups(canvas));

        return [
            null, // separator
            {
                content: groups.length > 1 ? `Custom Group Color (${groups.length})` : "Custom Group Color",
                callback: () => openGroupColorPicker(groups, canvas)
            }
        ];
    },

    // Button in the selection toolbox (works for nodes and groups in both renderers)
    getSelectionToolboxCommands(selectedItem) {
        return isNode(selectedItem) || isGroup(selectedItem) ? [COMMAND_ID] : [];
    },

    // Commands for keyboard shortcuts and the selection toolbox
    commands: [
        {
            id: COMMAND_ID,
            label: "Custom Color",
            icon: "icon-[lucide--palette]",
            function: openForSelection
        }
    ],

    // Keybindings
    keybindings: [
        {
            combo: { key: "c" },
            commandId: COMMAND_ID
        }
    ]
});
