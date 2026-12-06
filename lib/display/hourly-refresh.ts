/**
 * Screens that redraw once an hour at a set minute, device time.
 *
 * Nilapadu's hourly ingest runs at :47 UTC (:17 India time) and takes a
 * minute or two, so its screen redraws at :22, when the new headlines are in.
 * Sleeping a whole hour between redraws also saves the battery.
 */
export const HOURLY_SCREENS: ReadonlyMap<string, number> = new Map([
	["nilapadu", 22],
]);

/** Seconds after the set minute to aim for, so that minute has begun. */
const MARGIN_SECONDS = 2;

/** Never tell the device to sleep less than this. */
const MIN_SECONDS = 5;

/** Over an hour's sleep the device's timer drifts, and waking takes Wi-Fi
 * time: a wake this close before the minute, or this long after it, counts
 * as the hourly redraw (it beeps, and sleeps until the next hour). */
const EARLY_MS = 2 * 60_000;
const LATE_MS = 5 * 60_000;

/** Minute and second of the hour in the time zone (UTC if it can't be read).
 * Time zones such as India's are offset by half an hour, so the minute must
 * be read in the device's own zone. */
function minuteAndSecond(timezone: string, now: Date) {
	let parts: Intl.DateTimeFormatPart[];
	try {
		parts = new Intl.DateTimeFormat("en-GB", {
			timeZone: timezone,
			minute: "2-digit",
			second: "2-digit",
		}).formatToParts(now);
	} catch {
		return { minute: now.getUTCMinutes(), second: now.getUTCSeconds() };
	}
	const get = (type: string) =>
		Number.parseInt(parts.find((p) => p.type === type)?.value ?? "0", 10);
	return { minute: get("minute"), second: get("second") };
}

/** Milliseconds from now to the next `minute` past the hour, device time
 * (0 to 3600 s; 0 exactly at the minute). */
function msToMinute(minute: number, timezone: string, now: Date): number {
	const t = minuteAndSecond(timezone, now);
	const ms =
		((minute - t.minute) * 60 - t.second) * 1000 - (now.getTime() % 1000);
	return ms < 0 ? ms + 3_600_000 : ms;
}

/** Seconds until just after the next `minute` past the hour, device time.
 * A wake at the minute, or up to 2 minutes early, waits for the next hour. */
export function secondsUntilMinuteOfHour(
	minute: number,
	timezone: string,
	now: Date = new Date(),
): number {
	let ms = msToMinute(minute, timezone, now);
	if (ms <= EARLY_MS) ms += 3_600_000;
	// Round part-seconds up, so the device never wakes early.
	const seconds = Math.ceil(ms / 1000);
	return Math.max(seconds + MARGIN_SECONDS, MIN_SECONDS);
}

/** True when this wake is the hourly redraw: from 2 minutes before the
 * minute to 5 minutes after it, device time. */
export function isHourlyWake(
	minute: number,
	timezone: string,
	now: Date = new Date(),
): boolean {
	const ms = msToMinute(minute, timezone, now);
	return ms <= EARLY_MS || ms >= 3_600_000 - LATE_MS;
}
