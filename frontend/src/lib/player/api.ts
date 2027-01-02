import { hueForId } from './format';
import type { Playlist, Track } from './types';

// Same-origin: the backend serves the API under /api, and in dev Vite
// forwards /api to it (see the proxy in vite.config.ts).
const API_BASE = '/api';

type TrackDto = {
	id: string;
	title: string;
	artist: string;
	album: string;
	track_number: number | null;
	duration: number;
	playlist_id: string;
	cover_id: string | null;
};

type PlaylistDto = {
	id: string;
	name: string;
	track_count: number;
	cover_id: string | null;
};

type LyricsDto = {
	lyrics: string | null;
};

export function songLabel(count: number): string {
	return `${count} song${count === 1 ? '' : 's'}`;
}

function coverUrl(coverId: string | null): string | null {
	return coverId ? `${API_BASE}/covers/${coverId}` : null;
}

function toTrack(dto: TrackDto): Track {
	return {
		id: dto.id,
		title: dto.title,
		artist: dto.artist,
		album: dto.album,
		durationSec: dto.duration,
		playlistId: dto.playlist_id,
		streamUrl: `${API_BASE}/stream/${dto.id}`,
		hue: hueForId(dto.id),
		coverUrl: coverUrl(dto.cover_id)
	};
}

function toPlaylist(dto: PlaylistDto): Playlist {
	return {
		id: dto.id,
		name: dto.name,
		desc: songLabel(dto.track_count),
		hue: hueForId(dto.id),
		coverUrl: coverUrl(dto.cover_id)
	};
}

export async function fetchTracks(): Promise<Track[]> {
	const res = await fetch(`${API_BASE}/tracks`);
	if (!res.ok) throw new Error(`Failed to fetch tracks: ${res.status}`);
	const dtos: TrackDto[] = await res.json();
	return dtos.map(toTrack);
}

export async function fetchPlaylists(): Promise<Playlist[]> {
	const res = await fetch(`${API_BASE}/playlists`);
	if (!res.ok) throw new Error(`Failed to fetch playlists: ${res.status}`);
	const dtos: PlaylistDto[] = await res.json();
	return dtos.map(toPlaylist);
}

export async function fetchLyrics(trackId: string, signal: AbortSignal): Promise<string | null> {
	const res = await fetch(`${API_BASE}/tracks/${trackId}/lyrics`, { signal });
	if (!res.ok) throw new Error(`Failed to fetch lyrics: ${res.status}`);
	const dto: LyricsDto = await res.json();
	return dto.lyrics;
}
