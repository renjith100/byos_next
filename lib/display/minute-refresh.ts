/**
 * Screens that should redraw right after each full minute (e.g. a clock).
 *
 * The device sleeps for `refresh_rate` seconds counted from when it goes to
 * sleep, and each wake takes several seconds of work, so a fixed rate of 60
 * makes rounds of ~70 s: the clock lags and skips a minute every few rounds.
 * For these screens we answer "sleep until just after the next full minute"
 * instead, which lines the device up with the minute on every wake.
 */
export const MINUTE_ALIGNED_SCREENS = new Set(["clock"]);

/** Seconds after the full minute to aim for, so the new minute has begun. */
const MARGIN_SECONDS = 2;

/** Never tell the device to sleep less than this. */
const MIN_SECONDS = 5;

export function secondsUntilNextMinute(nowMs: number = Date.now()): number {
	const msIntoMinute = nowMs % 60_000;
	const seconds = Math.ceil((60_000 - msIntoMinute) / 1000) + MARGIN_SECONDS;
	return Math.max(seconds, MIN_SECONDS);
}
