<script lang="ts">
	import { player } from '../store.svelte';

	// Font size of the lyrics themselves; the messages in their place stay small.
	let { textClass }: { textClass: string } = $props();

	let lyrics = $derived(player.lyrics);
</script>

{#if lyrics.status === 'loaded'}
	<p class="leading-[1.6] font-bold whitespace-pre-wrap text-ink-3 {textClass}">{lyrics.text}</p>
{:else}
	<p class="text-[13px] text-ink-faint">
		{#if lyrics.status === 'loading'}
			Loading lyrics…
		{:else if lyrics.status === 'none'}
			No lyrics for this song.
		{:else}
			Couldn't load the lyrics.
		{/if}
	</p>
{/if}
