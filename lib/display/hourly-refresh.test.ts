import { isHourlyWake, secondsUntilMinuteOfHour } from "./hourly-refresh";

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
		expect(secondsUntilMinuteOfHour(22, IN, new Date(at2222 - 180_500))).toBe(
			181 + 2,
		);
	});

	it("a wake up to 2 minutes early counts as on time: next hour", () => {
		// 22:21:58 India (timer ran a little fast) → 23:22:02, not a second redraw
		expect(secondsUntilMinuteOfHour(22, IN, new Date(at2222 - 2000))).toBe(
			3600 + 2 + 2,
		);
	});
});

describe("isHourlyWake", () => {
	it("is true from 2 minutes before :22 to 5 minutes after, device time", () => {
		expect(isHourlyWake(22, IN, new Date(at2222))).toBe(true);
		expect(isHourlyWake(22, IN, new Date(at2222 - 2000))).toBe(true);
		expect(isHourlyWake(22, IN, new Date(at2222 - 120_000))).toBe(true);
		expect(isHourlyWake(22, IN, new Date(at2222 + 4 * 60_000))).toBe(true);
		expect(isHourlyWake(22, IN, new Date(at2222 - 121_000))).toBe(false);
		expect(isHourlyWake(22, IN, new Date(at2222 + 5 * 60_000 + 1000))).toBe(
			false,
		);
		expect(isHourlyWake(22, "UTC", new Date(at2222))).toBe(false);
	});
});
