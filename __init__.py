"""ComfyUI custom node color extension."""

import logging

WEB_DIRECTORY = "./js"

try:
    from .nodes import CustomNodeColorExtension
except ImportError as e:
    # An older ComfyUI without the V3 node API: the color picker still loads, only the Hex nodes are left out
    logging.warning(f"[custom-node-color] The Hex nodes need a newer ComfyUI and were not loaded: {e}")
    NODE_CLASS_MAPPINGS = {}
    __all__ = ["WEB_DIRECTORY", "NODE_CLASS_MAPPINGS"]
else:
    async def comfy_entrypoint() -> CustomNodeColorExtension:
        return CustomNodeColorExtension()

    __all__ = ["WEB_DIRECTORY", "comfy_entrypoint"]
