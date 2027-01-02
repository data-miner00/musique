import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Cover from './Cover.svelte';
// The component's sizing and cropping come from the app's stylesheet.
import '../../../routes/layout.css';

// 2x1 and 1x1 GIFs, so the two can be told apart once loaded.
const WIDE = 'data:image/gif;base64,R0lGODlhAgABAIAAAP///wAAACwAAAAAAgABAAACAgQKADs=';
const SQUARE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const BROKEN = 'data:image/png;base64,bm90IGFuIGltYWdl';

const item = (id: string, coverUrl: string | null) => ({ id, hue: 0, coverUrl });

const image = (container: Element) => container.querySelector('img');
const stripes = (container: Element) =>
	getComputedStyle(container.querySelector('div > div')!).backgroundImage;

describe('Cover.svelte', () => {
	it('shows the image over the stripes', async () => {
		const { container } = await render(Cover, { of: item('a', WIDE), size: 40 });

		await expect.poll(() => image(container)?.naturalWidth).toBe(2);
		expect(stripes(container)).toContain('repeating-linear-gradient');
	});

	it('fills the square by cropping, never stretching', async () => {
		const { container } = await render(Cover, { of: item('a', WIDE), size: 40 });

		const { width, height } = image(container)!.getBoundingClientRect();
		expect([width, height]).toEqual([40, 40]);
		expect(getComputedStyle(image(container)!).objectFit).toBe('cover');
	});

	it('shows only the stripes without an image', async () => {
		const { container } = await render(Cover, { of: item('a', null), size: 40 });

		expect(image(container)).toBeNull();
		expect(stripes(container)).toContain('repeating-linear-gradient');
	});

	it('falls back to the stripes when the image fails, until it gets another one', async () => {
		const { container, rerender } = await render(Cover, { of: item('a', BROKEN), size: 40 });
		await expect.poll(() => image(container)).toBeNull();

		await rerender({ of: item('b', SQUARE) });
		await expect.poll(() => image(container)?.naturalWidth).toBe(1);
	});

	it('never leaves the previous image up while the next one loads', async () => {
		const { container, rerender } = await render(Cover, { of: item('a', WIDE), size: 40 });
		const first = image(container);

		await rerender({ of: item('b', SQUARE) });

		expect(image(container)).not.toBe(first);
	});

	// Tracks on one album share a cover, and a Wi-Fi hiccup must not hide it
	// from the now-playing bar for the rest of the album.
	it('tries a failed image again for the next track, even at the same address', async () => {
		const { container, rerender } = await render(Cover, { of: item('a', BROKEN), size: 40 });
		let failures = 0;
		// Error events don't bubble, but they can be captured on the way down.
		container.addEventListener('error', () => failures++, true);
		await expect.poll(() => image(container)).toBeNull();
		failures = 0;

		await rerender({ of: item('b', BROKEN) });
		await expect.poll(() => failures).toBe(1);

		await rerender({ of: item('a', BROKEN) });
		await expect.poll(() => failures).toBe(2);
	});
});
