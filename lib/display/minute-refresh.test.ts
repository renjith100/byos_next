import { secondsUntilNextMinute } from "./minute-refresh";

// 2026-12-05 08:52:00 UTC
const minuteStart = Date.UTC(2026, 11, 5, 8, 52, 0);

describe("secondsUntilNextMinute", () => {
	it("sleeps until 2 s after the next full minute", () => {
		expect(secondsUntilNextMinute(minuteStart + 10_000)).toBe(52);
		expect(secondsUntilNextMinute(minuteStart + 12_000)).toBe(50);
	});

	it("rounds part-seconds up so it never wakes early", () => {
		expect(secondsUntilNextMinute(minuteStart + 10_500)).toBe(52);
	});

	it("at the full minute, waits for the next one", () => {
		expect(secondsUntilNextMinute(minuteStart)).toBe(62);
	});

	it("never goes below the minimum", () => {
		expect(secondsUntilNextMinute(minuteStart + 59_000)).toBe(5);
		expect(secondsUntilNextMinute(minuteStart + 59_900)).toBe(5);
	});
});
