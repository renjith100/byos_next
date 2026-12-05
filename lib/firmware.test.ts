import { firmwareUpdatesEnabled } from "./firmware";

describe("firmwareUpdatesEnabled", () => {
	it("is on by default and for other values", () => {
		expect(firmwareUpdatesEnabled(undefined)).toBe(true);
		expect(firmwareUpdatesEnabled("")).toBe(true);
		expect(firmwareUpdatesEnabled("true")).toBe(true);
	});

	it("is off for false, 0, no and off, in any case, with spaces", () => {
		for (const v of ["false", "False", "FALSE", " false ", "0", "no", "OFF"]) {
			expect(firmwareUpdatesEnabled(v)).toBe(false);
		}
	});
});
