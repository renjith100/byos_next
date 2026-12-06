import { isMinuteOfHour, secondsUntilMinuteOfHour } from "./hourly-refresh";

// 2026-12-06 16:52:00 UTC = 22:22:00 India time (UTC+5:30)
const at2222 = Date.UTC(2026, 11, 6, 16, 52, 0);
const IN = "Asia/Kolkata";

describe("secondsUntilMinuteOfHour", () => {
	it("sleeps until 2 s after :22 the same hour", () => {
		// 22:10:00 India → 12 minutes to go
		expect(
			secondsUntilMinuteOfHour(22, IN, new Date(at2222 - 12 * 60_000)),
		).toBe(12 * 60 + 2);
	});

	it("just after :22, waits for the next hour", () => {
		// 22:22:02 India (the board has just woken) → 23:22:02
		expect(secondsUntilMinuteOfHour(22, IN, new Date(at2222 + 2000))).toBe(
			3600 - 2 + 2,
		);
	});

	it("reads the minute in the device's time zone, not UTC", () => {
		// 16:52 UTC is :52 in UTC but :22 in India
		expect(secondsUntilMinuteOfHour(22, "UTC", new Date(at2222))).toBe(
			30 * 60 + 2,
		);
	});

	it("rounds part-seconds up so it never wakes early", () => {
		expect(secondsUntilMinuteOfHour(22, IN, new Date(at2222 - 60_500))).toBe(
			61 + 2,
		);
	});

	it("never goes below the minimum", () => {
		expect(secondsUntilMinuteOfHour(22, IN, new Date(at2222 - 1000))).toBe(5);
	});
});

describe("isMinuteOfHour", () => {
	it("is true during :22 device time", () => {
		expect(isMinuteOfHour(22, IN, new Date(at2222 + 59_000))).toBe(true);
		expect(isMinuteOfHour(22, IN, new Date(at2222 + 60_000))).toBe(false);
		expect(isMinuteOfHour(22, "UTC", new Date(at2222))).toBe(false);
	});
});
