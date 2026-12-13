// js/node_presets.js
// Style presets: a node's colors, shape and effects saved under a name, to put on other nodes from the picker or
// the node's right-click menu. One preset can be the default, which every new node starts with.
import { EFFECT_NAMES, getEffect, setEffect, normalizeEffectValue } from "./node_effects.js";

const STORAGE_KEY = "ComfyUI_CustomColorNode_Presets";
const SHAPES = [1, 2, 4]; // Box, Round, Card; no shape (null) is the frontend's default

const colorOrNull = (value) => typeof value === "string" && value.trim() ? value.trim() : null;
const shapeOrNull = (value) => SHAPES.includes(value) ? value : null;

/** A preset as stored, with anything unknown or hand-edited dropped; null when it isn't one */
function cleanPreset(p) {
    if (!p || typeof p !== "object" || typeof p.id !== "string" || !p.id) return null;
    const effects = Object.fromEntries(EFFECT_NAMES.map(name => [name, normalizeEffectValue(name, p.effects?.[name])]));
    return {
        id: p.id,
        name: typeof p.name === "string" && p.name.trim() ? p.name.trim().slice(0, 40) : "Preset",
        bgcolor: colorOrNull(p.bgcolor),
        color: colorOrNull(p.color),
        shape: shapeOrNull(p.shape),
        effects,
    };
}

export const Presets = {
    /** { list: [preset], defaultId: id | null } */
    load() {
        let data;
        try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { data = null; }
        const list = (Array.isArray(data?.list) ? data.list : []).map(cleanPreset).filter(Boolean);
        const defaultId = list.some(p => p.id === data?.defaultId) ? data.defaultId : null;
        return { list, defaultId };
    },
    store(data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    },
    list() {
        return this.load().list;
    },
    get(id) {
        return this.list().find(p => p.id === id) ?? null;
    },
    defaultId() {
        return this.load().defaultId;
    },
    /** The preset new nodes start with, or null */
    defaultPreset() {
        const { list, defaultId } = this.load();
        return list.find(p => p.id === defaultId) ?? null;
    },
    /** "Preset N", one more than the highest N in use */
    nextName() {
        const used = this.list().map(p => /^Preset (\d+)$/.exec(p.name)?.[1]).filter(Boolean).map(Number);
        return `Preset ${used.length ? Math.max(...used) + 1 : 1}`;
    },
    /** Saves a style as a new preset (at the end of the list) and returns it */
    add(name, style) {
        const data = this.load();
        const preset = cleanPreset({ ...style, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name });
        data.list.push(preset);
        this.store(data);
        return preset;
    },
    update(id, changes) {
        const data = this.load();
        data.list = data.list.map(p => p.id === id ? cleanPreset({ ...p, ...changes, id }) : p);
        this.store(data);
    },
    remove(id) {
        const data = this.load();
        data.list = data.list.filter(p => p.id !== id);
        if (data.defaultId === id) data.defaultId = null;
        this.store(data);
    },
    /** Makes a preset the default for new nodes; null clears it */
    setDefault(id) {
        const data = this.load();
        data.defaultId = data.list.some(p => p.id === id) ? id : null;
        this.store(data);
    },
};

/** A node's style as a preset stores it */
export function captureStyle(node) {
    return {
        bgcolor: colorOrNull(node.bgcolor),
        color: colorOrNull(node.color),
        shape: shapeOrNull(node.shape),
        effects: Object.fromEntries(EFFECT_NAMES.map(name => [name, getEffect(node, name)])),
    };
}

/**
 * Puts a preset's style on a node. Color, bgcolor and shape are accessor properties in the new frontend, so they
 * are cleared by assigning undefined (the theme's colors, the default shape).
 */
export function applyStyle(node, preset) {
    node.bgcolor = preset.bgcolor ?? undefined;
    node.color = preset.color ?? undefined;
    node.shape = preset.shape ?? undefined;
    EFFECT_NAMES.forEach(name => setEffect(node, name, preset.effects?.[name] ?? null));
}

/** Whether a node looks like a preset: same colors, shape and effects */
export function matchesStyle(node, preset) {
    const style = captureStyle(node);
    const same = (a, b) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
    return same(style.bgcolor, preset.bgcolor) && same(style.color, preset.color) && style.shape === preset.shape
        && EFFECT_NAMES.every(name => JSON.stringify(style.effects[name]) === JSON.stringify(preset.effects?.[name] ?? null));
}

const NO_STYLE = { bgcolor: null, color: null, shape: null, effects: {} };

/**
 * Gives a node that was just created the default preset, if there is one. Called from the nodeCreated hook, which
 * runs in the node's constructor, so the node is drawn with it from the first frame and the add is one undo step.
 * Left alone: nodes created while a workflow loads (or undo/redo rebuilds it), nodes the frontend keeps for itself
 * (notes, reroutes, primitives, subgraphs) and nodes that come with a look of their own (API nodes are yellow).
 * A node that is then filled from saved data (a paste, a subgraph being built) gets its saved look instead, so
 * a copy stays a copy.
 */
export function applyDefaultPreset(node, { configuringGraph = false } = {}) {
    if (configuringGraph || node.isVirtualNode || node.constructor?.isVirtualNode || node.isSubgraphNode?.()) return;
    if (node.color || node.bgcolor || node.shape != null) return;
    const preset = Presets.defaultPreset();
    if (!preset) return;
    applyStyle(node, preset);
    const configure = node.configure;
    if (typeof configure !== "function") return;
    // Another extension may have put its own configure on this node already: it is put back, never deleted
    const hadOwn = Object.prototype.hasOwnProperty.call(node, "configure");
    let armed = true;
    const wrapper = function (...args) {
        if (armed) {
            disarm();
            applyStyle(this, NO_STYLE);
        }
        return configure.apply(this, args);
    };
    const disarm = () => {
        armed = false;
        if (node.configure !== wrapper) return; // someone wrapped it since: leave theirs, ours just passes through
        if (hadOwn) node.configure = configure;
        else delete node.configure;
    };
    node.configure = wrapper;
    // Not filled from saved data right after it was made: it is a new node and keeps the default
    queueMicrotask(disarm);
}
