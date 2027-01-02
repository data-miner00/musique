<script lang="ts">
	import { untrack } from 'svelte';
	import { player } from '../store.svelte';
	import Cover from './Cover.svelte';
	import Icon from './Icon.svelte';
	import LyricsText from './LyricsText.svelte';
	import ProgressBar from './ProgressBar.svelte';
	import QueueList from './QueueList.svelte';
	import { formatTime } from '../format';

	let bg1 = $derived(`oklch(24% 0.06 ${player.currentTrack.hue})`);
	let mobilePanel = $derived<'lyrics' | 'queue' | null>(
		player.showLyrics ? 'lyrics' : player.showQueue ? 'queue' : null
	);

	// Lyrics are only fetched while someone is looking: when the panel opens,
	// and for each new track while it stays open.
	$effect(() => {
		if (player.showLyrics && player.currentTrackId) untrack(() => void player.loadLyrics());
	});
</script>

<div
	class="fixed inset-0 z-50 flex flex-col items-center p-6 lg:p-9"
	style="background: linear-gradient(160deg, {bg1}, oklch(9% 0.01 260) 68%)"
>
	<div class="mb-5 flex w-full max-w-[1360px] flex-shrink-0 items-center justify-between">
		<button
			onclick={() => player.closeNowPlaying()}
			class="flex items-center gap-2 text-[13px] font-semibold text-ink-3"
			aria-label="Minimize now playing"
		>
			<Icon name="chevron-down" size={20} />
			<span class="hidden lg:inline">Minimize</span>
		</button>
		<span class="hidden text-[11px] font-bold tracking-[1.5px] text-ink-dim lg:inline"
			>NOW PLAYING</span
		>
		<span class="text-[10px] font-bold tracking-[1.5px] text-ink-dim lg:hidden"
			>{player.queueSource?.name ?? ''}</span
		>
		<div class="flex items-center gap-4">
			<button onclick={() => player.toggleLyrics()} aria-label="Toggle lyrics">
				<Icon name="lyrics" size={18} class={player.showLyrics ? 'text-accent' : 'text-ink-dim'} />
			</button>
			<button onclick={() => player.toggleQueue()} aria-label="Toggle queue">
				<Icon name="queue" size={18} class={player.showQueue ? 'text-accent' : 'text-ink-dim'} />
			</button>
		</div>
	</div>

	<div
		class="flex w-full max-w-[1360px] flex-1 flex-col items-center justify-center gap-7 overflow-y-auto lg:flex-row lg:items-center lg:gap-14 lg:overflow-visible"
	>
		<div class="flex w-full max-w-[420px] flex-shrink-0 flex-col items-center gap-6">
			<!-- A panel replaces the cover on mobile only; on desktop it sits beside it. -->
			<div class={mobilePanel === null ? 'contents' : 'hidden lg:contents'}>
				<Cover
					of={player.currentTrack}
					size="clamp(220px, 55vw, 380px)"
					class="shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]"
				/>
				<div class="flex h-[26px] items-end gap-[3px]">
					{#each player.visualizerBars as h, i (i)}
						<div
							class="w-[3px] rounded-sm bg-accent transition-[height] duration-300"
							style="height:{h}%; opacity:{player.isPlaying ? 1 : 0.25}"
						></div>
					{/each}
				</div>
			</div>
			{#if mobilePanel === 'lyrics'}
				<!-- Keyed so each track's lyrics start at the top. -->
				{#key player.currentTrackId}
					<div class="max-h-[42vh] w-full overflow-y-auto py-2 lg:hidden">
						<LyricsText textClass="text-[17px]" />
					</div>
				{/key}
			{:else if mobilePanel === 'queue'}
				<div class="flex max-h-[42vh] w-full flex-col gap-1 overflow-y-auto py-2 lg:hidden">
					<QueueList />
				</div>
			{/if}

			<div class="text-center">
				<div class="text-2xl font-extrabold text-ink lg:text-[28px]">
					{player.currentTrack.title}
				</div>
				<div class="mt-1.5 text-[15px] text-ink-dim">{player.currentTrack.artist}</div>
			</div>

			<div class="flex w-full items-center gap-2.5">
				<span class="w-8 text-right text-[11px] text-ink-dimmer">{player.elapsedLabel}</span>
				<ProgressBar
					value={player.displayProgress}
					onSeek={(r) => player.seek(r)}
					onPreview={(r) => player.previewSeek(r)}
					step={player.seekStep}
					height={5}
					fillColor="var(--color-accent)"
				/>
				<span class="w-8 text-[11px] text-ink-dimmer"
					>{formatTime(player.currentTrack.durationSec)}</span
				>
			</div>

			<div class="flex items-center gap-6.5">
				<button onclick={() => player.toggleShuffle()} aria-label="Shuffle">
					<Icon
						name="shuffle"
						size={18}
						class={player.shuffleOn ? 'text-accent' : 'text-ink-dim'}
					/>
				</button>
				<button onclick={() => player.prevTrack()} aria-label="Previous track">
					<Icon name="prev" size={20} class="text-ink-3" />
				</button>
				<button
					onclick={() => player.togglePlay()}
					class="flex h-13 w-13 items-center justify-center rounded-full bg-accent lg:h-[52px] lg:w-[52px]"
					aria-label={player.isPlaying ? 'Pause' : 'Play'}
				>
					<Icon name={player.isPlaying ? 'pause' : 'play'} size={20} class="text-panel-2" />
				</button>
				<button onclick={() => player.nextTrack()} aria-label="Next track">
					<Icon name="next" size={20} class="text-ink-3" />
				</button>
				<button onclick={() => player.cycleRepeat()} aria-label="Repeat: {player.repeatMode}">
					<Icon
						name={player.repeatMode === 'one' ? 'repeat-one' : 'repeat'}
						size={18}
						class={player.repeatMode === 'off' ? 'text-ink-dim' : 'text-accent'}
					/>
				</button>
			</div>
		</div>

		{#if player.showLyrics}
			{#key player.currentTrackId}
				<div class="hidden max-h-[520px] w-[360px] flex-col gap-4.5 overflow-y-auto p-2 lg:flex">
					<span class="text-xs font-bold tracking-wide text-ink-dimmer">LYRICS</span>
					<LyricsText textClass="text-[19px]" />
				</div>
			{/key}
		{:else if player.showQueue}
			<div class="hidden max-h-[520px] w-[320px] flex-col gap-1 overflow-y-auto p-2 lg:flex">
				<span class="mb-2.5 px-2 text-xs font-bold tracking-wide text-ink-dimmer">NEXT UP</span>
				<QueueList />
			</div>
		{/if}
	</div>
</div>
