import { afterEach, describe, it, expect, vi } from 'vitest';
import { PlayerStore, ALL_TRACKS_PLAYLIST_ID } from './store.svelte';
import type { Track } from './types';

type FakeAudio = HTMLAudioElement & { fire: (type: string) => void };

function makeTrack(id: string, overrides: Partial<Track> = {}): Track {
	return {
		id,
		title: `Title ${id}`,
		artist: 'Some Artist',
		album: 'Some Album',
		durationSec: 200,
		playlistId: 'p1',
		streamUrl: `http://localhost:8000/stream/${id}`,
		hue: 0,
		coverUrl: null,
		...overrides
	};
}

function fakeAudio(duration: number): FakeAudio {
	const listeners: Record<string, () => void> = {};
	return {
		currentTime: 0,
		duration,
		volume: 1,
		muted: false,
		src: '',
		addEventListener: (type: string, listener: () => void) => {
			listeners[type] = listener;
		},
		fire: (type: string) => listeners[type]?.(),
		play: () => Promise.resolve(),
		pause: () => {}
	} as unknown as FakeAudio;
}

function fakeStorage(initial: Record<string, string> = {}) {
	const data = new Map(Object.entries(initial));
	return {
		data,
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => void data.set(key, value)
	};
}

function storeWithLibrary(options: ConstructorParameters<typeof PlayerStore>[0] = {}): PlayerStore {
	const store = new PlayerStore(options);
	const p1Tracks = ['t1', 't2', 't3'].map((id) => makeTrack(id, { playlistId: 'p1' }));
	const p2Tracks = [makeTrack('t4', { playlistId: 'p2', title: 'Midnight Run', artist: 'Nova' })];
	const allTracks = [...p1Tracks, ...p2Tracks];

	store.tracksByPlaylist = {
		p1: p1Tracks,
		p2: p2Tracks,
		[ALL_TRACKS_PLAYLIST_ID]: allTracks
	};
	store.playlists = [
		{ id: ALL_TRACKS_PLAYLIST_ID, name: 'All Tracks', desc: '4 songs', hue: 0, coverUrl: null },
		{ id: 'p1', name: 'Folder One', desc: '3 songs', hue: 10, coverUrl: null },
		{ id: 'p2', name: 'Folder Two', desc: '1 song', hue: 20, coverUrl: null }
	];
	store.activePlaylistId = 'p1';
	// loadLibrary() does this once the tracks are in.
	store.restoreSaved();
	return store;
}

const ids = (tracks: Track[]) => tracks.map((t) => t.id);

describe('PlayerStore', () => {
	it('playTrack starts playback of the given track from the beginning', () => {
		const store = storeWithLibrary();

		store.playTrack('t2');

		expect(store.currentTrackId).toBe('t2');
		expect(store.isPlaying).toBe(true);
		expect(store.progress).toBe(0);
	});

	it('currentTrack reflects the actually-playing track even after browsing to a different playlist', () => {
		const store = storeWithLibrary();
		store.playTrack('t2');

		store.selectPlaylist('p2');

		expect(store.currentTrack.id).toBe('t2');
	});

	describe('queue', () => {
		it('playTrack captures the list on screen as the queue', () => {
			const store = storeWithLibrary();

			store.playTrack('t2');

			expect(ids(store.queue)).toEqual(['t1', 't2', 't3']);
			expect(ids(store.upNext)).toEqual(['t3']);
			expect(store.queueSource).toEqual({ id: 'p1', name: 'Folder One' });
		});

		it('next keeps following the queue after browsing elsewhere', () => {
			const store = storeWithLibrary();
			store.playTrack('t1');

			store.selectPlaylist('p2');
			store.nextTrack();
			expect(store.currentTrackId).toBe('t2');

			store.goSearch();
			store.nextTrack();
			expect(store.currentTrackId).toBe('t3');
		});

		it('playing from search captures the results at that moment', () => {
			const store = storeWithLibrary();
			store.goSearch();
			store.searchQuery = 'title';
			store.playTrack('t2');

			store.searchQuery = 'nova';
			store.nextTrack();

			expect(store.currentTrackId).toBe('t3');
			expect(store.queueSource?.name).toBe('Search results');
		});

		it('plays the next track in the queue when a song ends', () => {
			const audio = fakeAudio(200);
			const store = storeWithLibrary({ audio });
			store.playTrack('t1');

			audio.fire('ended');

			expect(store.currentTrackId).toBe('t2');
			expect(store.isPlaying).toBe(true);
		});

		it('playFromQueue jumps within the queue without rebuilding it', () => {
			const store = storeWithLibrary();
			store.playTrack('t1');
			store.selectPlaylist('p2');

			store.playFromQueue('t3');

			expect(store.currentTrackId).toBe('t3');
			expect(ids(store.queue)).toEqual(['t1', 't2', 't3']);
		});

		it('toggleActivePlaylist starts the browsed playlist, then pauses it', () => {
			const store = storeWithLibrary();

			store.toggleActivePlaylist();
			expect(store.currentTrackId).toBe('t1');
			expect(store.activePlaylistPlaying).toBe(true);

			store.toggleActivePlaylist();
			expect(store.currentTrackId).toBe('t1');
			expect(store.isPlaying).toBe(false);

			store.selectPlaylist('p2');
			store.toggleActivePlaylist();
			expect(store.currentTrackId).toBe('t4');
			expect(store.isPlaying).toBe(true);
		});
	});

	describe('repeat', () => {
		it('cycleRepeat steps through off, all and one', () => {
			const store = storeWithLibrary();
			expect(store.repeatMode).toBe('off');

			store.cycleRepeat();
			expect(store.repeatMode).toBe('all');

			store.cycleRepeat();
			expect(store.repeatMode).toBe('one');

			store.cycleRepeat();
			expect(store.repeatMode).toBe('off');
		});

		it('off: next on the last track rests on the first track, paused', () => {
			const audio = fakeAudio(200);
			const store = storeWithLibrary({ audio });
			store.playTrack('t3');

			store.nextTrack();

			expect(store.currentTrackId).toBe('t1');
			expect(store.isPlaying).toBe(false);
			expect(store.progress).toBe(0);
			expect(audio.src).toBe('http://localhost:8000/stream/t1');
		});

		it('off: previous on the first track restarts it', () => {
			const store = storeWithLibrary();
			store.playTrack('t1');

			store.prevTrack();

			expect(store.currentTrackId).toBe('t1');
			expect(store.isPlaying).toBe(true);
		});

		it('all: next and previous wrap around the queue', () => {
			const store = storeWithLibrary();
			store.cycleRepeat();
			store.playTrack('t3');

			store.nextTrack();
			expect(store.currentTrackId).toBe('t1');

			store.prevTrack();
			expect(store.currentTrackId).toBe('t3');
		});

		it('one: the song restarts when it ends, but next still moves on', () => {
			const audio = fakeAudio(200);
			const store = storeWithLibrary({ audio });
			store.cycleRepeat();
			store.cycleRepeat();
			store.playTrack('t1');
			audio.currentTime = 200;

			audio.fire('ended');
			expect(store.currentTrackId).toBe('t1');
			expect(audio.currentTime).toBe(0);

			store.nextTrack();
			expect(store.currentTrackId).toBe('t2');
			expect(store.repeatMode).toBe('one');
		});
	});

	it('previous restarts the current song when more than 3 seconds in', () => {
		const store = storeWithLibrary();
		store.playTrack('t2');
		store.seek(0.5);

		store.prevTrack();
		expect(store.currentTrackId).toBe('t2');
		expect(store.progress).toBe(0);

		store.prevTrack();
		expect(store.currentTrackId).toBe('t1');
	});

	describe('shuffle', () => {
		it('puts the current song first and plays every other track once', () => {
			const store = storeWithLibrary({ random: () => 0 });
			store.playTrack('t2');

			store.toggleShuffle();

			expect(ids(store.queue)).toEqual(['t2', 't3', 't1']);
			store.nextTrack();
			expect(store.currentTrackId).toBe('t3');
			store.nextTrack();
			expect(store.currentTrackId).toBe('t1');
		});

		it('turning it off carries on from the current song in the original order', () => {
			const store = storeWithLibrary({ random: () => 0 });
			store.playTrack('t2');
			store.toggleShuffle();

			store.toggleShuffle();

			expect(ids(store.queue)).toEqual(['t1', 't2', 't3']);
			store.nextTrack();
			expect(store.currentTrackId).toBe('t3');
		});

		it('with repeat all, a new lap never opens with the song that just finished', () => {
			// With random() === 0 the fresh order would open with t2, the song
			// that just finished, so the store has to move it off the front.
			const store = storeWithLibrary({ random: () => 0 });
			store.toggleShuffle();
			store.cycleRepeat();
			store.playTrack('t1');
			expect(ids(store.queue)).toEqual(['t1', 't3', 't2']);
			store.nextTrack();
			store.nextTrack();

			store.nextTrack();

			expect(store.currentTrackId).toBe('t3');
			expect(ids(store.queue).sort()).toEqual(['t1', 't2', 't3']);
		});
	});

	describe('remembered state', () => {
		it('restores the queue, the song and the position, paused', () => {
			const storage = fakeStorage();
			const first = storeWithLibrary({ storage, audio: fakeAudio(200) });
			first.playTrack('t2');
			first.seek(0.25);

			const audio = fakeAudio(200);
			const second = storeWithLibrary({ storage, audio });

			expect(ids(second.queue)).toEqual(['t1', 't2', 't3']);
			expect(second.queueSource).toEqual({ id: 'p1', name: 'Folder One' });
			expect(second.currentTrackId).toBe('t2');
			expect(second.progress).toBe(0.25);
			expect(second.isPlaying).toBe(false);
			expect(audio.src).toBe('http://localhost:8000/stream/t2');
			expect(audio.currentTime).toBe(50);
		});

		it('restores volume, mute, shuffle and repeat', () => {
			const storage = fakeStorage();
			const first = storeWithLibrary({ storage });
			first.setVolume(0.3);
			first.toggleMute();
			first.toggleShuffle();
			first.cycleRepeat();

			const second = storeWithLibrary({ storage });

			expect(second.volume).toBe(0.3);
			expect(second.muted).toBe(true);
			expect(second.shuffleOn).toBe(true);
			expect(second.repeatMode).toBe('all');
		});

		it('drops tracks that have left the library and rests on the first remaining one', () => {
			const storage = fakeStorage();
			const first = storeWithLibrary({ storage });
			first.playTrack('t2');
			first.seek(0.5);

			const remaining = [makeTrack('t1'), makeTrack('t3')];
			const second = new PlayerStore({ storage });
			second.tracksByPlaylist = { p1: remaining, [ALL_TRACKS_PLAYLIST_ID]: remaining };
			second.restoreSaved();

			expect(ids(second.queue)).toEqual(['t1', 't3']);
			expect(second.currentTrackId).toBe('t1');
			expect(second.progress).toBe(0);
		});

		it('ignores corrupt storage', () => {
			const storage = fakeStorage({
				'musique:playback': '{not json',
				'musique:queue': '{"queueIds": "nope"}'
			});

			const store = storeWithLibrary({ storage });

			expect(store.volume).toBe(0.7);
			expect(store.queue).toEqual([]);
			expect(store.currentTrackId).toBeNull();
		});

		it('saves nothing until the saved state has been read back', () => {
			const storage = fakeStorage({ 'musique:playback': '{"volume":0.3}' });
			const store = new PlayerStore({ storage });

			store.setVolume(0.9);

			expect(storage.data.get('musique:playback')).toBe('{"volume":0.3}');
		});
	});

	it('toggleMute keeps the level, and changing the volume unmutes', () => {
		const audio = fakeAudio(200);
		const store = storeWithLibrary({ audio });
		store.setVolume(0.4);

		store.toggleMute();
		expect(store.muted).toBe(true);
		expect(audio.muted).toBe(true);
		expect(store.volume).toBe(0.4);

		store.setVolume(0.6);
		expect(store.muted).toBe(false);
		expect(audio.muted).toBe(false);
	});

	it('toggleLike flips the liked state for a track', () => {
		const store = storeWithLibrary();
		expect(store.isLiked('t1')).toBe(false);

		store.toggleLike('t1');
		expect(store.isLiked('t1')).toBe(true);

		store.toggleLike('t1');
		expect(store.isLiked('t1')).toBe(false);
	});

	it('seek moves the audio to the matching position in the track', () => {
		const audio = fakeAudio(200);
		const store = storeWithLibrary({ audio });
		store.playTrack('t1');

		store.seek(0.5);

		expect(audio.currentTime).toBe(100);
		expect(store.progress).toBe(0.5);
	});

	it('seek does nothing when no track is loaded', () => {
		const audio = fakeAudio(200);
		const store = storeWithLibrary({ audio });

		store.seek(0.5);

		expect(audio.currentTime).toBe(0);
		expect(store.progress).toBe(0);
	});

	it('seek clamps ratios outside 0..1', () => {
		const store = storeWithLibrary();
		store.playTrack('t1');

		store.seek(-0.5);
		expect(store.progress).toBe(0);

		store.seek(1.5);
		expect(store.progress).toBe(1);
	});

	it('setVolume clamps ratios outside 0..1', () => {
		const store = storeWithLibrary();

		store.setVolume(-0.5);
		expect(store.volume).toBe(0);

		store.setVolume(1.5);
		expect(store.volume).toBe(1);
	});

	it('searchResults filters the full library by title, artist, or album, case-insensitively', () => {
		const store = storeWithLibrary();

		store.searchQuery = 'NOVA';

		expect(store.searchResults.map((t) => t.id)).toEqual(['t4']);
	});

	it('searchResults is empty when the query is blank', () => {
		const store = storeWithLibrary();

		store.searchQuery = '   ';

		expect(store.searchResults).toEqual([]);
	});

	describe('covers', () => {
		const trackDto = (id: string, cover_id: string | null) => ({
			id,
			title: id,
			artist: 'Some Artist',
			album: 'Some Album',
			track_number: null,
			duration: 200,
			playlist_id: 'p1',
			cover_id
		});

		async function loadedStore(tracks: unknown[], playlistCoverId: string | null = null) {
			const bodies: Record<string, unknown> = {
				'/api/tracks': tracks,
				'/api/playlists': [
					{ id: 'p1', name: 'Folder One', track_count: tracks.length, cover_id: playlistCoverId }
				]
			};
			vi.stubGlobal('fetch', async (url: string) => Response.json(bodies[url]));
			const store = new PlayerStore({ storage: null });
			await store.loadLibrary();
			return store;
		}

		afterEach(() => vi.unstubAllGlobals());

		it('tracks and playlists get the address of their cover, or null without one', async () => {
			const store = await loadedStore([trackDto('t1', 'abc'), trackDto('t2', null)], 'abc');

			const tracks = store.tracksByPlaylist['p1'];
			expect(tracks.map((t) => t.coverUrl)).toEqual(['/api/covers/abc', null]);
			expect(store.playlists.find((p) => p.id === 'p1')?.coverUrl).toBe('/api/covers/abc');
		});

		it('All Tracks shows the cover of its first track that has one', async () => {
			const some = await loadedStore([
				trackDto('t1', null),
				trackDto('t2', 'second'),
				trackDto('t3', 'third')
			]);
			const none = await loadedStore([trackDto('t1', null)]);

			const allTracksCover = (store: PlayerStore) =>
				store.playlists.find((p) => p.id === ALL_TRACKS_PLAYLIST_ID)?.coverUrl;
			expect(allTracksCover(some)).toBe('/api/covers/second');
			expect(allTracksCover(none)).toBeNull();
		});
	});

	describe('lyrics', () => {
		type Answer = (lyrics: string | null | Error) => void;

		// Each request waits in `asked` until the test answers it.
		function storeAskingForLyrics() {
			const asked: { url: string; answer: Answer }[] = [];
			vi.stubGlobal(
				'fetch',
				(url: string) =>
					new Promise<Response>((resolve, reject) => {
						const answer: Answer = (lyrics) =>
							lyrics instanceof Error ? reject(lyrics) : resolve(Response.json({ lyrics }));
						asked.push({ url, answer });
					})
			);
			return { store: storeWithLibrary(), asked };
		}

		afterEach(() => vi.unstubAllGlobals());

		it('loads the lyrics of the current track', async () => {
			const { store, asked } = storeAskingForLyrics();
			store.playTrack('t1');

			const loading = store.loadLyrics();
			expect(store.lyrics).toEqual({ status: 'loading' });
			expect(asked[0].url).toBe('/api/tracks/t1/lyrics');

			asked[0].answer('line one\nline two');
			await loading;
			expect(store.lyrics).toEqual({ status: 'loaded', text: 'line one\nline two' });
		});

		it('tells no lyrics apart from a failure', async () => {
			const { store, asked } = storeAskingForLyrics();
			store.playTrack('t1');

			const none = store.loadLyrics();
			asked[0].answer(null);
			await none;
			expect(store.lyrics).toEqual({ status: 'none' });

			store.playTrack('t2');
			const failed = store.loadLyrics();
			asked[1].answer(new Error('offline'));
			await failed;
			expect(store.lyrics).toEqual({ status: 'failed' });
		});

		it("never shows another track's lyrics, even when their answer comes late", async () => {
			const { store, asked } = storeAskingForLyrics();
			store.playTrack('t1');
			const first = store.loadLyrics();
			store.playTrack('t2');
			const second = store.loadLyrics();

			asked[1].answer('second song');
			await second;
			asked[0].answer('first song');
			await first;
			expect(store.lyrics).toEqual({ status: 'loaded', text: 'second song' });

			store.playTrack('t3');
			expect(store.lyrics).toEqual({ status: 'loading' });
		});

		it('asks once per track, but tries again after a failure', async () => {
			const { store, asked } = storeAskingForLyrics();
			store.playTrack('t1');

			const failed = store.loadLyrics();
			await store.loadLyrics();
			expect(asked).toHaveLength(1);
			asked[0].answer(new Error('offline'));
			await failed;

			const retried = store.loadLyrics();
			expect(asked).toHaveLength(2);
			asked[1].answer('words');
			await retried;

			await store.loadLyrics();
			expect(asked).toHaveLength(2);
		});

		it('opening lyrics from the now-playing bar opens the full-screen player', () => {
			const store = storeWithLibrary();
			store.toggleQueue();

			store.openLyrics();

			expect([store.nowPlayingOpen, store.showLyrics, store.showQueue]).toEqual([
				true,
				true,
				false
			]);
		});
	});
});
