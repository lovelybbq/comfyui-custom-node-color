<div align="center">

<img src="icon/icon.png" width="112" alt="Custom Node Color icon">

# Custom Node Color

**A color picker for ComfyUI nodes and groups that looks like it shipped with ComfyUI.**<br>
Colors, shapes, effects and presets, one press of <kbd>C</kbd> away.

[![Comfy Registry](https://img.shields.io/badge/Comfy_Registry-custom--node--color-1c1c1c?style=flat-square)](https://registry.comfy.org/nodes/custom-node-color)
[![Nodes 2.0](https://img.shields.io/badge/built_for-Nodes_2.0-445224?style=flat-square)](#-compatibility)
[![Frontend](https://img.shields.io/badge/frontend-1.60%2B-7f5c1f?style=flat-square)](#-compatibility)
[![License](https://img.shields.io/badge/license-MIT-5d1623?style=flat-square)](LICENSE)

<img src="screenshots/hero.png" width="100%" alt="Prompt and Sampling groups in green and bronze, the Custom Node Color picker open beside the KSampler">

</div>

## ✨ Highlights

- 🎨 **Native look.** Styled like ComfyUI's own menus, with its theme colors and corner sizes, dark or light.
- ⚡ **Fast.** Select nodes or groups, press <kbd>C</kbd>, pick, done. Batches work too.
- ⭐ **Favorites.** Keep up to 39 colors one click away, in the order you drag them into.
- ✦ **Effects.** Outline, tinted widgets and a side stripe, all in the node's own colors.
- 🗂️ **Presets.** Save a node's whole look and put it on other nodes, or make it the default for every new node.
- 🔤 **Readable text.** Text turns dark or light to match the color, so every label stays easy to read.
- 🖊️ **Eyedropper.** Take a color from anywhere on your screen.
- ↩️ **Safe.** One <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes a whole picker session, and everything is saved with the workflow.

## 🎨 The picker

<img src="screenshots/picker.png" align="right" width="300" alt="The picker with all favorites unfolded">

Select one or more nodes or groups, then press <kbd>C</kbd>, click the palette button in the selection toolbox, or right-click and choose **Custom Node Color**.

- **Header:** the name of the node or group you're coloring, with a dot in the current color. With several selected it shows a count, like "3 nodes".
- **Color:** saturation/value square, hue slider, RGB and HEX fields.
- **Eyedropper:** picks any pixel on your screen, even outside the browser.
- **Favorites:** ☆ saves the current color (up to 39). One row is always visible, and `…` unfolds the rest. Drag a color to reorder (hold it over `…` to drop it into the rest), and right-click it to **Remove** it.
- **Shapes:** Default, Box, Round and Card.
- **Darker header:** a deeper shade of the color for the title bar (on until you turn it off).
- **Reset:** ↺ puts the original color, shape and effects back.
- **Move it:** drag the three dots at the top. It stays inside the window and reopens where you left it.
- <kbd>Enter</kbd> applies, <kbd>Esc</kbd> cancels, and clicking away keeps your changes.

<br clear="right">

## ✦ Effects

Click ✦ at the end of the shape row to open the Effects menu. Every effect takes its color from the node, so there is nothing else to pick.

<img src="screenshots/effects.png" width="100%" alt="Four nodes with tinted widgets: alone, with Outline, with Stripe, and all three together">

| Effect | What it does | Settings |
| :--- | :--- | :--- |
| **Outline** | A line around the node in a lighter shade of its color. It can also outline each widget field. | Width 1–4 px, Tone, Widgets |
| **Tinted widgets** | Fields, toggles, sliders and the seed button take the node's colors. | None |
| **Stripe** | A line down the node's left edge, through the footer too, in a livelier shade of the node color. | Width 2, 3, 4 or 6 px, Tone |

**Tone** sets how dark or light the outline or stripe is. **Auto** in the middle is the shade picked for you, and each step is 10% darker or lighter. Your last width and tone are used for the next node.

<div align="center">
<img src="screenshots/effects-menu.png" width="620" alt="The Effects menu next to the picker, with Outline, Tinted widgets and Stripe turned on">
</div>

Effects are saved in the workflow and stay on the node when it's bypassed.

## 🗂️ Presets

<img src="screenshots/presets.png" width="100%" alt="The presets menu next to the picker, with Prompt marked as Default">

Click the swatch book at the top of the picker to open your presets.

- **Save as preset** saves the node's whole look (color, header, shape and effects) under a name.
- **Click** a preset to put it on the selected nodes. The menu stays open, so you can try a few, and **Cancel** undoes it.
- **Right-click** a preset to set it as the default, rename it, update it to the current look, or remove it.
- You can also right-click a node and use **Apply Preset**.

**Default preset:** every node you add starts with it. Workflows you open, pasted nodes and undo keep their saved look, so old workflows never change. Notes, reroutes, primitives, subgraphs and nodes with their own color (like API nodes) are left alone. Presets are kept in your browser.

## 🔤 Readable text

<div align="center">
<img src="screenshots/readable-text.png" width="620" alt="Dark and light nodes, each with readable text: light text on blue and bronze, dark text on their light versions">
</div>

On a light or mid-tone color, the title, labels, slot names, values and footer all switch to a text color that reads well on it (contrast of at least 4.5:1). Dark colors and ComfyUI's own palette colors keep the usual look.

## 🔷 Shapes and header

<div align="center">
<img src="screenshots/shapes.png" width="620" alt="Default, Box, Round and Card node shapes"><br>
<img src="screenshots/header.png" width="620" alt="A node with a darker header next to one with a flat header">
</div>

## 🧩 Whole workflows and groups

<img src="screenshots/workflow.png" width="100%" alt="A text-to-image workflow in four colored groups: Models, Prompt, Sampling and Output">

Select many nodes and press <kbd>C</kbd> to color them all at once. Groups work the same way: right-click a group and choose **Custom Group Color**, or select it and press <kbd>C</kbd>.

## 📦 Nodes

<img src="screenshots/hex-nodes.png" width="100%" alt="Hex Color Input connected to Convert HEX To RGB">

**Hex Color Input** gives you a color as a HEX string. It uses ComfyUI's own color widget (click the swatch, or type a HEX value), and **Pick Color** opens this extension's picker with your favorites and the eyedropper. The output is always `#RRGGBB` (any alpha is dropped).

**Convert HEX To RGB** turns a color into channels. Pick the color right on the node, or connect any HEX string to it, such as the output of Hex Color Input:

| | Name | Type | Example |
| :--- | :--- | :--- | :--- |
| Input | `color` | COLOR or STRING | `#FF5733`, `FF5733` or `#abc` |
| Output | `R`, `G`, `B` | INT | `255`, `87`, `51` |
| Output | `RGB` | STRING | `"255, 87, 51"` |

Both nodes use ComfyUI's V3 node API. Input that isn't valid HEX gives black instead of an error.

## ⌨️ Shortcuts

| Key | Action |
| :--- | :--- |
| <kbd>C</kbd> | Open the picker for the selected nodes or groups. Rebind it in **Settings → Keybinding** ("Custom Color"). |
| <kbd>Enter</kbd> / <kbd>Esc</kbd> | Apply / cancel. |
| <kbd>Delete</kbd> | Remove the focused favorite. |
| <kbd>Alt</kbd> + <kbd>←</kbd> / <kbd>→</kbd> | Move the focused favorite one place. |
| <kbd>Ctrl</kbd>+<kbd>Z</kbd> | Undo the whole picker session. |
| <kbd>↑</kbd> <kbd>↓</kbd> | Move through the Effects and Presets menus. |

## 📥 Installation

**ComfyUI Manager (recommended):** search for `Custom Node Color`, click **Install** and restart ComfyUI.

**Manual:**

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/lovelybbq/comfyui-custom-node-color.git
```

Then restart ComfyUI.

## ✅ Compatibility

- Built for **Nodes 2.0**. The classic (LiteGraph) canvas is no longer supported.
- Needs ComfyUI 0.48 or newer (frontend 1.60 or newer). On an older ComfyUI the picker still loads, but the Hex nodes are left out.
- On frontend 1.61 and older, the right-click menu only shows extension items when one node is selected. For batches, use <kbd>C</kbd> or the toolbox button.
- The group right-click menu doesn't take extension items, so select the group and press <kbd>C</kbd>.

| Browser | Eyedropper |
| :--- | :---: |
| Chrome, Edge, Opera | ✅ |
| Firefox, Safari | ❌ (the button is greyed out) |

Browsers only allow the eyedropper on HTTPS or `localhost`. If you open ComfyUI from another machine over plain HTTP (for example with `--listen`), the button is greyed out; hover it to see why.

<details>
<summary><b>Full controls reference</b></summary>

<br>

| Control | Where | What it does |
| :--- | :--- | :--- |
| **Header** | Top of the picker | The node or group name with a dot in the current color, or a count ("2 nodes, 1 group") when several are selected. |
| **Color** | Square and hue slider | Saturation/value square plus hue. RGB and HEX fields below it. |
| **Eyedropper** | 🖊️ next to HEX | Picks a pixel anywhere on the screen (Chromium browsers, on HTTPS or localhost). |
| **Favorite** | ☆ / ★ | Saves the current color or removes it. Up to 39, oldest first out, with a warning before one is replaced. |
| **Favorites row** | Under HEX | Click to use. Drag to reorder (hold over `…` to reach the rest; <kbd>Esc</kbd> puts it back). `…` unfolds the rest, click it again to fold. Right-click → **Remove**, or focus and press Delete. |
| **Reset** | ↺ | Puts every selected node back to its original color, shape and effects. |
| **Shape** | Shape icons | Default, Box, Round or Card (hover for the name). |
| **Darker header** | Icon after the shapes | A darker title bar. On at first; uncolored nodes then start from your last choice (kept when you press Done). |
| **Effects** | ✦ | Opens the Effects menu. Click an effect to turn it on or off. Enter or Space opens it, ↑/↓ move, Esc closes. |
| **Outline** | Effects menu | Line around the node. Width 1–4 px, Tone, and **Widgets** (a 1 px line around each field, on by default). |
| **Tinted widgets** | Effects menu | Fields take the header color (a darker node shade when the darker header is off). Toggles, sliders and the seed button use a light or deep version of the node color, whichever stands out (at least 3:1). |
| **Stripe** | Effects menu | Line down the left edge, through the footer. Width 2/3/4/6 px and Tone. Its color is the node color, more saturated and pushed lighter or darker so it shows (2:1). Almost white or grey nodes get a soft grey line. |
| **Tone** | Outline and Stripe | Auto in the middle. Each step left is 10% darker, each step right 10% lighter, two steps each way. |
| **Presets** | Swatch book, top right | Click a preset to apply it. **Save as preset** saves the first node's look, then type a name and press Enter. Right-click: **Set as default** / **Unset default**, **Rename**, **Update to current**, **Remove**. |
| **Move** | Three dots at the top | Drag to move. Stays inside the window, reopens where you left it. |
| **Done / Cancel** | Bottom | Enter applies, Esc cancels, clicking away keeps changes. Delete is blocked while the picker is open, so nodes can't be deleted by accident. |

</details>

## 🤝 Contributing

Issues and pull requests are welcome.

## 📄 License

[MIT](LICENSE)

<div align="center">
<sub>Made with 🎨 by <a href="https://github.com/lovelybbq">lovelybbq</a></sub>
</div>
