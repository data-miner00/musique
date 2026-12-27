# Musique

A personal, single-user, self-hosted music player for a folder of mp3 files you keep on your own machine.

## Run it with Docker

You need a Linux machine with Docker Engine 25 or later and the Compose plugin.

1. Copy the example settings, then set `MUSIC_FOLDER` in `.env` to the full path of your music folder:

   ```
   cp .env.example .env
   ```

2. Build and start the app:

   ```
   docker compose up -d --build
   ```

3. Open `http://<machine>:8000` from any device on your home network.

The music folder is mounted read-only, so the app can't change your files. The app comes back after a crash or a reboot, and stays stopped after `docker compose stop`. There is no login, so keep it on your home network.

To use another port, set `MUSIQUE_PORT` in `.env` and run `docker compose up -d`.

### Adding music

The music folder is scanned at startup, so restart the app after changing it:

```
docker compose restart
```

### Updating

```
git pull
docker compose up -d --build
```

### Tracks are missing

- Only `.mp3` files are listed.
- The app may not be allowed to read the files. It runs as user and group 1000 by default. Run `ls -ln` on your music folder to see who owns it, set `MUSIQUE_UID` and `MUSIQUE_GID` in `.env` to match, then run `docker compose up -d`.
- `docker compose logs` names each mp3 file that was skipped because it couldn't be read or is damaged. A folder the app can't open is skipped without a message, so check folder permissions too.

## Development

See the [backend README](backend/README.md) and the [frontend README](frontend/README.md).
