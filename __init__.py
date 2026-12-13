"""ComfyUI custom node color extension."""

from .nodes import CustomNodeColorExtension

WEB_DIRECTORY = "./js"


async def comfy_entrypoint() -> CustomNodeColorExtension:
    return CustomNodeColorExtension()


__all__ = ["WEB_DIRECTORY", "comfy_entrypoint"]
