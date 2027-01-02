# 04 — Running it with compose

**What to build:** On any Linux machine with Docker, the owner clones the repo, copies `.env.example` to `.env`, names their music folder, and runs `docker compose up -d --build`. The whole app is then on one port for every device on the home network, plays the music folder read-only, refuses to start on a missing or mistyped music-folder path, and comes back after a crash or reboot. Everything the owner normally changes lives in `.env`, and the root README walks them through it.

**Blocked by:** 03 — A Docker image, checked by a smoke test in CI

**Status:** done

Spec: [Containerize Musique with Docker](../spec.md), "Compose" and "Configuration and docs" sections. Decisions: [Compose file and configuration](../issues/06-compose-and-configuration.md).

Compose

- [x] With `.env` naming the music folder as `MUSIC_FOLDER`, `docker compose up -d --build` builds the image and serves the app at `http://<machine>:8000` to any device on the home network.
- [x] Without `MUSIC_FOLDER`, compose refuses to start with "set MUSIC_FOLDER in .env".
- [x] A mistyped `MUSIC_FOLDER` fails at startup instead of Docker creating an empty folder.
- [x] The music folder is mounted read-only at `/music`; the compose file shows `MUSIC_DIR: /music` next to the mount target, with a comment that they change together.
- [x] `MUSIQUE_PORT` in `.env` changes the published port (default 8000).
- [x] `MUSIQUE_UID` / `MUSIQUE_GID` in `.env` change the user the app runs as (default 1000:1000), without a rebuild.
- [x] The app comes back after a crash or a reboot, and stays stopped after `docker compose stop`.
- [x] After adding music, `docker compose restart` shows it in the Library.
- [x] No data volume, init process or health-check override is declared; the image's health check applies.

Configuration and docs

- [x] A root `.env.example` lists `MUSIC_FOLDER` (required, with an example path) and `MUSIQUE_PORT`, `MUSIQUE_UID`, `MUSIQUE_GID` commented out at their defaults.
- [x] A root `.gitignore` ignores `.env`.
- [x] A new root README has a short "Run it with Docker" section: set up `.env`, `docker compose up -d --build`, open `http://<machine>:8000`, `docker compose restart` after adding music, `git pull` then `docker compose up -d --build` to update, and what to check when tracks are missing (file permissions, `MUSIQUE_UID` / `MUSIQUE_GID`). It links to the backend and frontend READMEs for development.
- [x] `TODO.md`'s Phase 0 Docker items (Dockerfile, compose file, music-folder path convention) are ticked.

Owner's checklist (the agent can't reach the Docker daemon on the dev machine)

- [x] On a real machine with the real music folder: `docker compose up -d --build`, then open the app from a laptop and a phone on the home network; the Library loads, tracks play and seek.
- [x] `docker ps` shows the container healthy once the scan finishes.
- [x] Unset `MUSIC_FOLDER`, then mistype it: compose refuses to start each time.
- [x] `docker compose restart` after adding a track shows it; a reboot brings the app back.

## Comments

Implemented; **waiting on the owner's checklist** (2026-12-27). The agent's account can now reach Docker, so everything except a reboot, other devices and the real music folder was tested on the dev machine, using scratch copies of the repo and a sample folder:

- `up -d --build` serves the page and the track list through the machine's LAN address on a `MUSIQUE_PORT` other than 8000, and the container becomes healthy. The mount is read-only.
- A missing or empty `MUSIC_FOLDER` stops with "set MUSIC_FOLDER in .env". A mistyped one stops with "bind source path does not exist", and no folder is created.
- With `MUSIQUE_UID` / `MUSIQUE_GID` set to a user who can't read the files, the Library is empty; setting them back and running `up -d` lists the tracks again on the same image, without a rebuild.
- A new track appears after `docker compose restart`. The app came back after its process was killed, and stayed stopped after `docker compose stop`. The reboot half of that box is untested, so it stays unticked.
- An unreadable mp3 is named in the logs, but an unreadable folder is skipped without a message. The README says so; logging it would be a change to the scan.

**Run with the real music folder (2027-01-02).** `.env` now names it, and the app is running from this repo on the dev machine. What's left is a reboot, and the owner confirming sound and seeking on a phone and a laptop.

- The container is healthy and the Library lists the folder's one track. The streamed file is byte-identical to the original.
- In headless Chromium (muted), the track plays, seeks and pauses in both the desktop layout and an emulated phone layout.
- Another device on the home network loaded the page and streamed the track, going by the container's logs. They don't show what kind of device it was.
- Rechecked in a throwaway compose project: an empty and a mistyped `MUSIC_FOLDER` are refused, an added track shows after a restart, and the app comes back after a crash and stays stopped after `stop`.
- Reboot: not tested. The Docker service is enabled at boot and the container's restart policy is `unless-stopped`, so it should come back.

**Owner's checklist done (2027-01-02).** This replaces what was left above; nothing is left on this ticket.

- Reboot: the container started by itself 15 seconds after the machine booted, and is healthy.
- The owner confirmed the app works after the restart, and works well on their phone.
