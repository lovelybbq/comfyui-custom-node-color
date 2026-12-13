import { app } from "../../scripts/app.js";
import { LovelyColorPicker } from "./lovely_color_picker.js";

// Hex Color Input keeps ComfyUI's own color widget (V3 schema, see nodes.py) and gets one native
// button that opens this extension's picker (favorites, eyedropper) for the same widget.

/** "#abc", "abc", "#aabbccdd" → "#aabbcc"; anything without hex digits → "#000000" */
function toHex6(value) {
    let clean = String(value ?? "").replace(/[^0-9a-fA-F]/g, "");
    if (clean.length === 3) clean = clean.split("").map((c) => c + c).join("");
    clean = (clean || "000000").substring(0, 6).padEnd(6, "0");
    return "#" + clean.toLowerCase();
}

function addPickButton(node) {
    const colorWidget = node.widgets?.find((w) => w.name === "hex_color");
    if (!colorWidget || node.widgets.some((w) => w.name === "pick_color")) return;

    const setColor = (hex) => {
        colorWidget.value = hex;
        colorWidget.callback?.(hex);
        node.setDirtyCanvas?.(true, true);
    };

    const button = node.addWidget("button", "pick_color", null, () => {
        if (LovelyColorPicker.isOpen) return;
        // Cancel and Reset put back exactly what was there
        const original = colorWidget.value;
        const restore = () => setColor(original);
        try {
            new LovelyColorPicker({
                canvas: app.canvas,
                color: toHex6(original),
                title: node.getTitle?.() || node.title || "Hex Color Input",
                onChange: (hex) => setColor(toHex6(hex)),
                onCancel: restore,
                onReset: restore,
            });
        } catch (e) {
            console.error("[LovelyBBQ] Error opening Color Picker:", e);
        }
    }, { serialize: false });
    if (button) {
        button.label = "Pick Color";
        button.serialize = false;
    }
}

app.registerExtension({
    name: "Comfy.LovelyBBQ.HexNode",
    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== "HexColorInput") return;
        const onNodeCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            const result = onNodeCreated?.apply(this, arguments);
            addPickButton(this);
            return result;
        };
    },
});
