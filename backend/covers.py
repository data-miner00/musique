from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path

from mutagen.id3 import ID3, PictureType


@dataclass(frozen=True)
class Cover:
    id: str
    media_type: str
    data: bytes


def _media_type(data: bytes) -> str | None:
    """The image's type going by its first bytes, or None if unsupported.

    The type written in the tag isn't trusted: it is often wrong, and the
    browser must never be told that, say, an SVG with a script is a picture.
    """
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def find_cover(tags: ID3 | None) -> Cover | None:
    """The cover embedded in an mp3's tags, if there is one."""
    if tags is None:
        return None
    # The sort is stable, so without a front cover the first picture wins.
    pictures = sorted(tags.getall("APIC"), key=lambda p: p.type != PictureType.COVER_FRONT)
    for picture in pictures:
        media_type = _media_type(picture.data)
        if media_type is not None:
            cover_id = hashlib.sha1(picture.data).hexdigest()[:16]
            return Cover(id=cover_id, media_type=media_type, data=picture.data)
    return None


def read_cover(file_path: Path) -> Cover | None:
    """The cover embedded in the mp3 at `file_path`, if it can be read."""
    try:
        return find_cover(ID3(file_path))
    except Exception:
        # A damaged file can fail in more ways than mutagen's own errors.
        return None
