# 01 — The backend finds and serves covers

**What to build:** The scan notes each track's embedded cover, tracks and playlists in the API carry a `cover_id`, and `/api/covers/{cover_id}` returns the picture from the mp3 file.

**Blocked by:** none

**Status:** done

Spec: [Show real covers and lyrics](../spec.md), "Finding covers" and "Serving covers".

- [x] A track with an embedded JPEG, PNG, WebP or GIF has a `cover_id`; one without has `null`.
- [x] The front cover is chosen over other pictures; without one, the first usable picture is.
- [x] A picture that isn't one of those formats, or is only a link, counts as no cover, whatever type its tag claims.
- [x] Tracks with identical pictures share a `cover_id`.
- [x] A playlist's `cover_id` comes from its first track with a cover, or is `null`.
- [x] A track whose picture can't be read is still listed.
- [x] `/api/covers/{cover_id}` returns the exact image bytes, the detected type, `nosniff` and a one-year immutable cache header.
- [x] It returns 404 for an unknown id, a missing file and a picture that changed since the scan.
- [x] Image data is not kept in memory after the scan.

## Comments

Implemented on 2027-01-02. In a container with the real music folder, the owner's track gets a cover id and `/api/covers/{id}` returns its 294,767-byte JPEG.

Known limits, left as they are:

- In old ID3v2.2 tags holding several pictures with the same description, mutagen keeps only the last one, so the front cover can lose to another picture.
- When several tracks share a cover, it is read from one of their files. If that file is deleted, the cover is a 404 until the app restarts.
