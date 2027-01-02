<script lang="ts">
	let {
		of,
		size,
		rounded = true,
		class: className = ''
	}: {
		// A track or a playlist.
		of: { id: string; hue: number; coverUrl: string | null };
		size: number | string;
		rounded?: boolean;
		class?: string;
	} = $props();

	let hue = $derived(of.hue);

	// Cleared when the image fails, leaving the stripes. Reading the id makes the
	// next track try again, even when it shares the cover that failed.
	let src = $derived.by(() => {
		void of.id;
		return of.coverUrl;
	});

	function onImageError(e: Event) {
		// Ignore a late error from an image that has already been replaced.
		if ((e.currentTarget as HTMLImageElement).getAttribute('src') === src) src = null;
	}

	const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v);

	let radius = $derived(
		!rounded ? '0px' : typeof size === 'number' && size <= 100 ? '6px' : '16px'
	);
	let stripe = $derived(typeof size === 'number' ? Math.max(6, size / 10) : 14);
	let stripe2 = $derived(typeof size === 'number' ? Math.max(12, size / 5) : 28);
</script>

<div
	class="flex-shrink-0 overflow-hidden {className}"
	style="
		width:{px(size)}; height:{px(size)}; border-radius:{radius};
		background: repeating-linear-gradient(135deg, oklch(32% 0.05 {hue}), oklch(32% 0.05 {hue}) {stripe}px, oklch(22% 0.04 {hue}) {stripe}px, oklch(22% 0.04 {hue}) {stripe2}px);
	"
>
	{#if src}
		<!-- Keyed so the previous image goes at once, leaving the stripes up while the next loads. -->
		{#key src}
			<img loading="lazy" {src} alt="" class="h-full w-full object-cover" onerror={onImageError} />
		{/key}
	{/if}
</div>
