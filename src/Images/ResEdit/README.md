# ResEdit icons

These are ResEdit 2.1.3's original resource-type icons, extracted from
`.rsrc/ResEdit` in `Library/Developer/ResEdit.zip`, the archive used to build
Infinite HD. Artwork is by Apple Computer, Inc.

Run `uv run scripts/extract-resedit-icons.py` to regenerate them. The 32×32 sprite
cells in `Types.png` are indexed by resource type in `types.json`, with 16 cells
per row. Types with identical decoded pixels share a sprite cell and index.
The 17 types with color artwork use `icl4`; the remaining 128 use
monochrome `ICON` resources. There are no `icl8` type icons in this archive.

These icons are fallbacks when a resource preview is unavailable. Unknown types
use ResEdit's original `????` icon (`ICON` 1014).
