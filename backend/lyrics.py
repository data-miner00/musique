from __future__ import annotations

from pathlib import Path

from mutagen.id3 import ID3, ID3NoHeaderError


def read_lyrics(file_path: Path) -> str | None:
    """The plain lyrics embedded in the mp3 at `file_path`, or None without any.

    Raises if the file can't be read, and not only mutagen's own errors.
    """
    try:
        tags = ID3(file_path)
    except ID3NoHeaderError:
        return None
    for lyrics in tags.getall("USLT"):
        if lyrics.text.strip():
            return lyrics.text.replace("\r\n", "\n").replace("\r", "\n")
    return None
