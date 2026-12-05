/**
 * Sounds the device can play after drawing a screen.
 *
 * The server sends the notes themselves ("sound": [{ hz, ms }, ...] in the
 * /api/display answer), so a new or changed sound needs no new firmware.
 * hz = 0 is a pause. The firmware keeps at most 8 notes and 2 s in total.
 */
export type SoundNote = { hz: number; ms: number };

export const SOUNDS = {
	/** Two rising notes: the clock's new hour. */
	chime: [
		{ hz: 1047, ms: 120 },
		{ hz: 0, ms: 60 },
		{ hz: 1568, ms: 160 },
	],
	/** One short beep. */
	beep: [{ hz: 1760, ms: 150 }],
	/** Three sharp beeps, for something urgent. */
	alarm: [
		{ hz: 2093, ms: 100 },
		{ hz: 0, ms: 80 },
		{ hz: 2093, ms: 100 },
		{ hz: 0, ms: 80 },
		{ hz: 2093, ms: 100 },
	],
} satisfies Record<string, SoundNote[]>;

export type SoundName = keyof typeof SOUNDS;

/** No sound from any screen from 00:00 up to 07:00, device time. */
export const QUIET_HOURS = { fromHour: 0, toHour: 7 };

/** Hour and minute in the time zone, or undefined if they can't be read
 * (e.g. an unknown time zone name). Unreadable time means no sound. */
function localTime(timezone: string, now: Date) {
	let parts: Intl.DateTimeFormatPart[];
	try {
		parts = new Intl.DateTimeFormat("en-GB", {
			timeZone: timezone,
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
		}).formatToParts(now);
	} catch {
		return undefined;
	}
	const get = (type: string) =>
		Number.parseInt(parts.find((p) => p.type === type)?.value ?? "", 10);
	const hour = get("hour");
	const minute = get("minute");
	if (Number.isNaN(hour) || Number.isNaN(minute)) return undefined;
	return { hour, minute };
}

/** True from 00:00 up to 07:00 device time, and when the time can't be read. */
export function isQuietTime(timezone: string, now: Date = new Date()) {
	const time = localTime(timezone, now);
	if (!time) return true;
	return time.hour >= QUIET_HOURS.fromHour && time.hour < QUIET_HOURS.toHour;
}

/** True during the first minute of an hour (HH:00), device time. */
export function isTopOfHour(timezone: string, now: Date = new Date()) {
	return localTime(timezone, now)?.minute === 0;
}

/** The notes for a sound, or undefined during quiet hours. */
export function soundFor(
	name: SoundName,
	timezone: string,
	now: Date = new Date(),
): SoundNote[] | undefined {
	if (isQuietTime(timezone, now)) return undefined;
	return SOUNDS[name];
}
