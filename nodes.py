import re

from typing_extensions import override

from comfy_api.latest import ComfyExtension, io

if not hasattr(io, "Color"):
    raise ImportError("this ComfyUI's V3 node API has no Color input yet")


def normalize_hex(value):
    """Turns any color text into "#RRGGBB".

    Only hex digits are kept, the rest is dropped; 3 digits are doubled, fewer than 6 are padded with zeros,
    and an alpha pair ("#RRGGBBAA", as the color widget can give) is dropped.
    "#abc" -> "#AABBCC", "12" -> "#120000", "#7f5c1fcc" -> "#7F5C1F", no hex digits at all -> "#000000".
    """
    clean = re.sub(r"[^0-9a-fA-F]", "", value if isinstance(value, str) else "")
    if len(clean) == 3:
        clean = "".join(c * 2 for c in clean)
    if not clean:
        clean = "000000"
    clean = clean[:6].ljust(6, "0")
    return "#" + clean.upper()


class HexColorInput(io.ComfyNode):
    @classmethod
    def define_schema(cls) -> io.Schema:
        return io.Schema(
            node_id="HexColorInput",
            display_name="Hex Color Input",
            category="LovelyBBQ/Utils",
            description="Pick a color and get it as a HEX string (#RRGGBB).",
            search_aliases=["hex", "color", "colour", "color picker"],
            inputs=[
                # The socket keeps old workflows working, where a HEX string was linked into this input
                io.MultiType.Input(
                    io.Color.Input("hex_color", display_name="color", default="#000000", socketless=False,
                                   tooltip="The color. Click the swatch to pick it, or connect a HEX string."),
                    types=[io.String],
                ),
            ],
            outputs=[
                io.String.Output("HEX", display_name="HEX", tooltip="The color as #RRGGBB."),
            ],
        )

    @classmethod
    def execute(cls, hex_color) -> io.NodeOutput:
        return io.NodeOutput(normalize_hex(hex_color))


class ConvertHEXToRGB(io.ComfyNode):
    @classmethod
    def define_schema(cls) -> io.Schema:
        return io.Schema(
            node_id="ConvertHEXToRGB",
            display_name="Convert HEX To RGB",
            category="LovelyBBQ/Utils",
            description="Split a HEX color into red, green and blue (0-255).",
            search_aliases=["hex to rgb", "rgb", "color channels"],
            inputs=[
                # A color widget whose socket takes a color or any HEX text, such as Hex Color Input's output
                io.MultiType.Input(
                    io.Color.Input("hex_color", display_name="color", default="#000000", socketless=False,
                                   tooltip="The color: pick it here or connect a HEX string."),
                    types=[io.String],
                ),
            ],
            outputs=[
                io.Int.Output("R", display_name="R", tooltip="Red, 0-255."),
                io.Int.Output("G", display_name="G", tooltip="Green, 0-255."),
                io.Int.Output("B", display_name="B", tooltip="Blue, 0-255."),
                io.String.Output("RGB", display_name="RGB", tooltip='All three as text, like "255, 87, 51".'),
            ],
        )

    @classmethod
    def execute(cls, hex_color) -> io.NodeOutput:
        hex_color = normalize_hex(hex_color)[1:]
        r, g, b = (int(hex_color[i:i + 2], 16) for i in (0, 2, 4))
        return io.NodeOutput(r, g, b, f"{r}, {g}, {b}")


class CustomNodeColorExtension(ComfyExtension):
    @override
    async def get_node_list(self) -> list[type[io.ComfyNode]]:
        return [HexColorInput, ConvertHEXToRGB]
