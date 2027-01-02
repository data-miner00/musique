from mutagen.id3 import ID3


def lyrics_of_only_track(client):
    (track,) = client.get("/api/tracks").json()
    return client.get(f"/api/tracks/{track['id']}/lyrics")


def test_embedded_lyrics_are_returned_as_written(tmp_path, make_mp3, scanned_client):
    text = "[Verse 1]\nドアの音がする\n\n[Chorus]\n  言わないで"
    make_mp3(tmp_path / "song.mp3", lyrics=[text])

    response = lyrics_of_only_track(scanned_client())

    assert response.status_code == 200
    assert response.json() == {"lyrics": text}


def test_the_first_lyrics_with_any_text_are_used(tmp_path, make_mp3, scanned_client):
    make_mp3(tmp_path / "song.mp3", lyrics=[" \n ", "real words", "other words"])

    assert lyrics_of_only_track(scanned_client()).json() == {"lyrics": "real words"}


def test_windows_and_old_mac_line_breaks_become_plain_ones(tmp_path, make_mp3, scanned_client):
    make_mp3(tmp_path / "song.mp3", lyrics=["one\r\ntwo\rthree\nfour"])

    assert lyrics_of_only_track(scanned_client()).json() == {"lyrics": "one\ntwo\nthree\nfour"}


def test_a_track_without_lyrics_has_null(tmp_path, make_mp3, scanned_client):
    make_mp3(tmp_path / "song.mp3")

    response = lyrics_of_only_track(scanned_client())

    assert response.status_code == 200
    assert response.json() == {"lyrics": None}


def test_a_track_without_any_tags_has_null_lyrics(tmp_path, make_mp3, scanned_client):
    path = make_mp3(tmp_path / "song.mp3")
    ID3(path).delete()

    assert lyrics_of_only_track(scanned_client()).json() == {"lyrics": None}


def test_lyrics_of_an_unknown_track_are_404(scanned_client):
    assert scanned_client().get("/api/tracks/nope/lyrics").status_code == 404


def test_lyrics_are_404_once_the_file_is_gone(tmp_path, make_mp3, scanned_client):
    path = make_mp3(tmp_path / "song.mp3", lyrics=["words"])
    client = scanned_client()
    path.unlink()

    assert lyrics_of_only_track(client).status_code == 404


def test_lyrics_are_404_once_the_file_is_damaged(
    tmp_path, make_mp3, damage_mp3, scanned_client
):
    path = make_mp3(tmp_path / "song.mp3", lyrics=["words"])
    client = scanned_client()
    damage_mp3(path)

    assert lyrics_of_only_track(client).status_code == 404


def test_the_track_list_does_not_carry_lyrics(tmp_path, make_mp3, scanned_client):
    make_mp3(tmp_path / "song.mp3", lyrics=["words nobody asked for"])

    assert "words nobody asked for" not in scanned_client().get("/api/tracks").text
