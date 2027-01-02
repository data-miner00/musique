import pytest
from mutagen.id3 import PictureType

from library import scan_library

FRONT = PictureType.COVER_FRONT
BACK = PictureType.COVER_BACK
OTHER = PictureType.OTHER

JPEG = b"\xff\xd8\xff\xe0" + b"jpeg picture"
PNG = b"\x89PNG\r\n\x1a\n" + b"png picture"
WEBP = b"RIFF\x10\x00\x00\x00WEBP" + b"webp picture"
GIF = b"GIF89a" + b"gif picture"
SVG = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"


def test_track_with_an_embedded_cover_has_a_cover_id(tmp_path, make_mp3):
    make_mp3(tmp_path / "with.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    make_mp3(tmp_path / "without.mp3")

    lib = scan_library(tmp_path)

    cover_ids = {t.title: t.cover_id for t in lib.tracks}
    assert cover_ids["with"]
    assert cover_ids["without"] is None


def cover_id_of(path):
    """The cover id the scan gives the only track in `path`'s folder."""
    (track,) = scan_library(path.parent).tracks
    return track.cover_id


def test_the_front_cover_is_chosen_over_other_pictures(tmp_path, make_mp3):
    back = JPEG + b"back"
    front = JPEG + b"front"
    both = make_mp3(
        tmp_path / "a" / "song.mp3",
        pictures=[("image/jpeg", BACK, back), ("image/jpeg", FRONT, front)],
    )
    front_only = make_mp3(tmp_path / "b" / "song.mp3", pictures=[("image/jpeg", FRONT, front)])

    assert cover_id_of(both) == cover_id_of(front_only)


def test_without_a_front_cover_the_first_picture_is_used(tmp_path, make_mp3):
    several = make_mp3(
        tmp_path / "a" / "song.mp3",
        pictures=[("image/jpeg", BACK, JPEG), ("image/png", OTHER, PNG)],
    )
    first_only = make_mp3(tmp_path / "b" / "song.mp3", pictures=[("image/jpeg", BACK, JPEG)])

    assert cover_id_of(several) == cover_id_of(first_only)


def test_covers_in_older_id3v2_3_tags_are_found(tmp_path, make_mp3):
    path = make_mp3(tmp_path / "song.mp3", pictures=[("image/jpeg", FRONT, JPEG)], id3_version=3)

    assert cover_id_of(path)


@pytest.mark.parametrize("image", [JPEG, PNG, WEBP, GIF])
def test_supported_image_formats_count_as_a_cover(tmp_path, make_mp3, image):
    path = make_mp3(tmp_path / "song.mp3", pictures=[("", FRONT, image)])

    assert cover_id_of(path)


@pytest.mark.parametrize(
    ("claimed_type", "data"),
    [
        ("image/jpeg", SVG),
        ("image/jpeg", b""),
        ("image/jpeg", b"RIFF\x10\x00\x00\x00WAVE"),
        ("-->", b"http://example.com/cover.jpg"),
    ],
)
def test_anything_else_counts_as_no_cover(tmp_path, make_mp3, claimed_type, data):
    path = make_mp3(tmp_path / "song.mp3", pictures=[(claimed_type, FRONT, data)])

    assert cover_id_of(path) is None


def test_an_unusable_front_cover_gives_way_to_the_next_picture(tmp_path, make_mp3):
    path = make_mp3(
        tmp_path / "song.mp3", pictures=[("image/jpeg", FRONT, SVG), ("image/jpeg", OTHER, JPEG)]
    )

    assert cover_id_of(path)


def test_tracks_with_the_same_picture_share_a_cover_id(tmp_path, make_mp3):
    make_mp3(tmp_path / "one.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    make_mp3(tmp_path / "two.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    make_mp3(tmp_path / "other.mp3", pictures=[("image/png", FRONT, PNG)])

    cover_ids = {t.title: t.cover_id for t in scan_library(tmp_path).tracks}

    assert cover_ids["one"] == cover_ids["two"] != cover_ids["other"]


def test_a_playlist_takes_the_cover_of_its_first_track_that_has_one(tmp_path, make_mp3):
    make_mp3(tmp_path / "Mixed" / "1 plain.mp3")
    make_mp3(tmp_path / "Mixed" / "2 jpeg.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    make_mp3(tmp_path / "Mixed" / "3 png.mp3", pictures=[("image/png", FRONT, PNG)])
    make_mp3(tmp_path / "Plain" / "song.mp3")

    lib = scan_library(tmp_path)

    playlist_covers = {p.name: p.cover_id for p in lib.playlists}
    track_covers = {t.title: t.cover_id for t in lib.tracks}
    assert playlist_covers == {"Mixed": track_covers["2 jpeg"], "Plain": None}


def test_a_track_with_a_damaged_picture_tag_is_still_listed(tmp_path, make_mp3):
    path = make_mp3(tmp_path / "song.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    # Garble the picture frame's text encoding, MIME type and everything after.
    data = path.read_bytes()
    start = data.index(b"APIC") + 10
    end = data.index(JPEG) + len(JPEG)
    path.write_bytes(data[:start] + b"\xff" * (end - start) + data[end:])

    (track,) = scan_library(tmp_path).tracks

    assert (track.title, track.cover_id) == ("song", None)


def test_the_api_gives_tracks_and_playlists_their_cover_id(tmp_path, make_mp3, scanned_client):
    make_mp3(tmp_path / "With" / "song.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    make_mp3(tmp_path / "Without" / "song.mp3")
    client = scanned_client()

    playlists = {p["name"]: p for p in client.get("/api/playlists").json()}
    tracks = {t["playlist_id"]: t for t in client.get("/api/tracks").json()}

    cover_id = playlists["With"]["cover_id"]
    assert cover_id
    assert tracks[playlists["With"]["id"]]["cover_id"] == cover_id
    assert playlists["Without"]["cover_id"] is None
    assert tracks[playlists["Without"]["id"]]["cover_id"] is None


@pytest.mark.parametrize(
    ("image", "media_type"),
    [(JPEG, "image/jpeg"), (PNG, "image/png"), (WEBP, "image/webp"), (GIF, "image/gif")],
)
def test_a_cover_is_served_as_the_image_it_really_is(
    tmp_path, make_mp3, scanned_client, image, media_type
):
    make_mp3(tmp_path / "song.mp3", pictures=[("text/html", FRONT, image)])
    client = scanned_client()
    (track,) = client.get("/api/tracks").json()

    response = client.get(f"/api/covers/{track['cover_id']}")

    assert response.status_code == 200
    assert response.content == image
    assert response.headers["content-type"] == media_type
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["cache-control"] == "public, max-age=31536000, immutable"


def test_an_unknown_cover_is_404(scanned_client):
    response = scanned_client().get("/api/covers/nope")

    assert response.status_code == 404
    assert "cache-control" not in response.headers


@pytest.mark.parametrize("change", ["replaced", "removed", "deleted", "emptied", "damaged"])
def test_a_cover_that_changed_since_the_scan_is_404(
    tmp_path, make_mp3, damage_mp3, scanned_client, change
):
    path = make_mp3(tmp_path / "song.mp3", pictures=[("image/jpeg", FRONT, JPEG)])
    client = scanned_client()
    (track,) = client.get("/api/tracks").json()

    if change == "replaced":
        make_mp3(path, pictures=[("image/png", FRONT, PNG)])
    elif change == "removed":
        make_mp3(path)
    elif change == "deleted":
        path.unlink()
    elif change == "emptied":
        path.write_bytes(b"")
    else:
        damage_mp3(path)

    response = client.get(f"/api/covers/{track['cover_id']}")

    assert response.status_code == 404
    assert "cache-control" not in response.headers
