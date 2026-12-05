import { isQuietTime, isTopOfHour, SOUNDS, soundFor } from "./sounds";

// India is UTC+5:30: 07:00 IST = 01:30 UTC
const ist = (h: number, m: number, s = 12) =>
	new Date(Date.UTC(2026, 11, 5, h, m, s) - 5.5 * 3600_000);
const TZ = "Asia/Kolkata";

describe("isTopOfHour", () => {
	it("is true in the first minute of an hour, device time", () => {
		expect(isTopOfHour(TZ, ist(14, 0))).toBe(true);
		expect(isTopOfHour(TZ, ist(14, 1))).toBe(false);
		expect(isTopOfHour(TZ, ist(13, 59, 58))).toBe(false);
	});

	it("follows the device's time zone, not UTC", () => {
		// 14:00 IST is 08:30 UTC: top of the hour in India, not in London
		expect(isTopOfHour("Europe/London", ist(14, 0))).toBe(false);
	});
});

describe("quiet hours 00:00-07:00", () => {
	it("is quiet from midnight up to 7", () => {
		expect(isQuietTime(TZ, ist(0, 0))).toBe(true);
		expect(isQuietTime(TZ, ist(6, 59))).toBe(true);
	});

	it("is not quiet from 7 to midnight", () => {
		expect(isQuietTime(TZ, ist(7, 0))).toBe(false);
		expect(isQuietTime(TZ, ist(23, 0))).toBe(false);
	});

	it("gives no sound during quiet hours", () => {
		expect(soundFor("chime", TZ, ist(3, 0))).toBeUndefined();
		expect(soundFor("chime", TZ, ist(7, 0))).toEqual(SOUNDS.chime);
	});
});

describe("an unknown time zone", () => {
	it("gives no sound and doesn't throw", () => {
		expect(isTopOfHour("India/Kolkata", ist(14, 0))).toBe(false);
		expect(isQuietTime("Mars/Olympus", ist(14, 0))).toBe(true);
		expect(soundFor("chime", "Mars/Olympus", ist(14, 0))).toBeUndefined();
	});
});

describe("SOUNDS", () => {
	it("stay within the firmware's limits (8 notes, 2 s, 4000 Hz)", () => {
		for (const notes of Object.values(SOUNDS)) {
			expect(notes.length).toBeLessThanOrEqual(8);
			expect(notes.reduce((t, n) => t + n.ms, 0)).toBeLessThanOrEqual(2000);
			for (const n of notes) expect(n.hz).toBeLessThanOrEqual(4000);
		}
	});
});
