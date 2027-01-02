import contextlib
import importlib
import shutil
from collections.abc import Sequence
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from mutagen.id3 import APIC, ID3, USLT, PictureType

SILENCE = Path(__file__).parents[2] / "scripts" / "smoke-test" / "Silence.mp3"


@pytest.fixture
def make_mp3():
    """Writes a real, playable mp3 with the given pictures and lyrics embedded.

    Each picture is (MIME type claimed in the tag, picture type, image bytes).
    """

    def make(
        path: Path,
        pictures: Sequence[tuple[str, PictureType, bytes]] = (),
        lyrics: Sequence[str] = (),
        id3_version: int = 4,
    ) -> Path:
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SILENCE, path)
        tags = ID3()
        for i, (mime, picture_type, data) in enumerate(pictures):
            tags.add(APIC(encoding=3, mime=mime, type=picture_type, desc=f"picture {i}", data=data))
        for i, text in enumerate(lyrics):
            tags.add(USLT(encoding=3, lang="eng", desc=f"lyrics {i}", text=text))
        tags.save(path, v2_version=id3_version)
        return path

    return make


@pytest.fixture
def damage_mp3():
    """Overwrites an mp3 with tags that can't be parsed.

    The volume frame is too short, which mutagen fails on with a struct.error
    rather than one of its own errors.
    """

    def damage(path: Path) -> None:
        frame = b"RVA2\x00\x00\x00\x03\x00\x00" + bytes(3)
        path.write_bytes(b"ID3\x04\x00\x00\x00\x00\x00\x0d" + frame)

    return damage


def reload_main(monkeypatch, music_dir: Path, frontend_dir: Path | None = None):
    """main.py reads its settings at import time, so changing them takes a reload."""
    monkeypatch.setenv("MUSIC_DIR", str(music_dir))
    if frontend_dir is None:
        monkeypatch.delenv("FRONTEND_DIR", raising=False)
    else:
        monkeypatch.setenv("FRONTEND_DIR", str(frontend_dir))

    import main

    return importlib.reload(main)


@pytest.fixture
def make_client(tmp_path, monkeypatch):
    """Makes a TestClient backed by a stubbed library scan.

    scan_library is replaced with a fixed Library — the scan itself is
    covered separately by test_library.py and test_covers.py.
    """

    def make(frontend_dir: Path | None = None) -> TestClient:
        from library import Playlist

        main = reload_main(monkeypatch, tmp_path, frontend_dir)

        (tmp_path / "song.mp3").write_bytes(b"fake-audio-bytes")

        track = main.Track(
            id="track-1",
            title="Test Song",
            artist="Test Artist",
            album="Test Album",
            track_number=1,
            duration=180.0,
            relative_path=Path("song.mp3"),
            playlist_id="playlist-1",
            cover_id=None,
        )
        playlist = Playlist(id="playlist-1", name="Root", track_ids=["track-1"])
        fake_library = main.Library(tracks=[track], playlists=[playlist])

        monkeypatch.setattr(main, "scan_library", lambda root: fake_library)

        return TestClient(main.app)

    return make


@pytest.fixture
def client(make_client):
    """The backend as in dev: API only, no frontend build to serve."""
    with make_client() as test_client:
        yield test_client


@pytest.fixture
def scanned_client(tmp_path, monkeypatch):
    """The backend after really scanning whatever the test put in tmp_path.

    Call it once the files are in place: the scan runs at startup.
    """
    with contextlib.ExitStack() as stack:

        def start() -> TestClient:
            main = reload_main(monkeypatch, tmp_path)
            return stack.enter_context(TestClient(main.app))

        yield start
