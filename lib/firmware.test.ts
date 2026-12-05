import { firmwareUpdatesEnabled } from "./firmware";

describe("firmwareUpdatesEnabled", () => {
	it("is on by default and for other values", () => {
		// Check the real default, whatever this machine's .env says
		const saved = process.env.FIRMWARE_UPDATES;
		delete process.env.FIRMWARE_UPDATES;
		try {
			expect(firmwareUpdatesEnabled()).toBe(true);
		} finally {
			if (saved === undefined) delete process.env.FIRMWARE_UPDATES;
			else process.env.FIRMWARE_UPDATES = saved;
		}
		expect(firmwareUpdatesEnabled("")).toBe(true);
		expect(firmwareUpdatesEnabled("true")).toBe(true);
	});

	it("is off for false, 0, no and off, in any case, with spaces", () => {
		for (const v of ["false", "False", "FALSE", " false ", "0", "no", "OFF"]) {
			expect(firmwareUpdatesEnabled(v)).toBe(false);
		}
	});
});
