#!/usr/bin/env python3
"""Extract ResEdit's type icons from the archive used to build Infinite HD."""

import json
import zipfile
from pathlib import Path

import macresources
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "src/Images/ResEdit"
ICON_SIZE = 32
SPRITE_COLUMNS = 16
PALETTE_16 = [
    0xFFFFFF,
    0xFCF305,
    0xFF6402,
    0xDD0806,
    0xF20884,
    0x4600A5,
    0x0000D4,
    0x02ABEA,
    0x1FB714,
    0x006411,
    0x562C05,
    0x90713A,
    0xC0C0C0,
    0x808080,
    0x404040,
    0x000000,
]


def main():
    with zipfile.ZipFile(ROOT / "Library/Developer/ResEdit.zip") as archive:
        resources = {
            (bytes(resource.type), resource.id): resource
            for resource in macresources.parse_file(archive.read(".rsrc/ResEdit"))
        }
    # ResEdit names these ICON resources after the FourCC they represent.
    icons = sorted(
        (resource.name, resource.id, bytes(resource))
        for (kind, resource_id), resource in resources.items()
        if kind == b"ICON"
        and 1000 <= resource_id < 1300
        and resource.name
        and len(resource.name) == 4
    )
    index = {}
    positions = {}
    unique_icons = []
    for name, resource_id, mono in icons:
        color = resources.get((b"icl4", resource_id))
        image = bitmap(bytes(color), 4) if color is not None else bitmap(mono)
        image.putalpha(calc_mask(mono))
        pixels = image.tobytes()
        position = positions.get(pixels)
        if position is None:
            position = len(unique_icons)
            positions[pixels] = position
            unique_icons.append(image)
        index[name] = position
    height = ((len(unique_icons) + SPRITE_COLUMNS - 1) // SPRITE_COLUMNS) * ICON_SIZE
    sprite = Image.new("RGBA", (SPRITE_COLUMNS * ICON_SIZE, height))
    for position, image in enumerate(unique_icons):
        sprite.paste(
            image,
            (
                position % SPRITE_COLUMNS * ICON_SIZE,
                position // SPRITE_COLUMNS * ICON_SIZE,
            ),
        )
    DEST.mkdir(exist_ok=True)
    sprite.save(DEST / "Types.png", optimize=True)
    (DEST / "types.json").write_text(json.dumps(index, indent=4) + "\n")
    print(
        f"Extracted {len(icons)} resource types using {len(unique_icons)} unique icons."
    )


def bitmap(data: bytes, depth: int = 1) -> Image.Image:
    image = Image.new("RGBA", (ICON_SIZE, ICON_SIZE))
    for pixel in range(ICON_SIZE * ICON_SIZE):
        if depth == 4:
            value = PALETTE_16[(data[pixel // 2] >> (0 if pixel % 2 else 4)) & 15]
        else:
            value = 0 if data[pixel // 8] & (128 >> (pixel % 8)) else 0xFFFFFF
        image.putpixel(
            (pixel % ICON_SIZE, pixel // ICON_SIZE),
            (value >> 16, (value >> 8) & 255, value & 255, 255),
        )
    return image


def calc_mask(mono: bytes) -> Image.Image:
    """Keep ink and enclosed areas opaque, as QuickDraw's CalcMask does."""
    mask = Image.new("L", (ICON_SIZE, ICON_SIZE), 255)
    pending = [
        point
        for edge in range(ICON_SIZE)
        for point in (
            (edge, 0),
            (edge, ICON_SIZE - 1),
            (0, edge),
            (ICON_SIZE - 1, edge),
        )
    ]
    while pending:
        x, y = pending.pop()
        if not (0 <= x < ICON_SIZE and 0 <= y < ICON_SIZE):
            continue
        pixel = y * ICON_SIZE + x
        if mask.getpixel((x, y)) == 0 or mono[pixel // 8] & (128 >> (pixel % 8)):
            continue
        mask.putpixel((x, y), 0)
        pending.extend(((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))
    return mask


if __name__ == "__main__":
    main()
