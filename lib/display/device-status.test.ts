import {
	batteryPercent,
	deviceStatusQuery,
	parseDeviceStatus,
	wifiBars,
} from "./device-status";

describe("batteryPercent", () => {
	it("maps 3.6-4.2 V to 0-100 %", () => {
		expect(batteryPercent(3.6)).toBe(0);
		expect(batteryPercent(3.9)).toBe(50);
		expect(batteryPercent(4.18)).toBe(97);
		expect(batteryPercent(4.4)).toBe(100);
		expect(batteryPercent(3.2)).toBe(0);
	});

	it("gives nothing for a missing or zero reading", () => {
		expect(batteryPercent(Number.NaN)).toBeUndefined();
		expect(batteryPercent(0)).toBeUndefined();
	});
});

describe("wifiBars", () => {
	it("maps RSSI to 0-4 bars", () => {
		expect(wifiBars(-50)).toBe(4);
		expect(wifiBars(-57)).toBe(3);
		expect(wifiBars(-70)).toBe(2);
		expect(wifiBars(-80)).toBe(1);
		expect(wifiBars(-90)).toBe(0);
	});

	it("gives nothing for a missing reading", () => {
		expect(wifiBars(Number.NaN)).toBeUndefined();
		expect(wifiBars(0)).toBeUndefined();
	});
});

describe("from the device's headers to the picture and back", () => {
	it("round-trips battery and Wi-Fi", () => {
		const query = deviceStatusQuery({ batteryVoltage: "4.18", rssi: "-57" });
		expect(query).toBe("battery=97&wifi=3");
		expect(parseDeviceStatus(new URLSearchParams(query))).toEqual({
			battery: 97,
			wifi: 3,
		});
	});

	it("leaves the picture without a status when nothing is known", () => {
		expect(deviceStatusQuery({ batteryVoltage: null, rssi: null })).toBe("");
		expect(parseDeviceStatus(new URLSearchParams("width=800"))).toBeUndefined();
	});

	it("clamps values from the address", () => {
		expect(
			parseDeviceStatus(new URLSearchParams("battery=250&wifi=9")),
		).toEqual({ battery: 100, wifi: 4 });
	});
});

describe("time zone in the picture's address", () => {
	it("adds a known zone and reads it back", () => {
		const q = deviceStatusQuery(
			{ batteryVoltage: null, rssi: null },
			"Asia/Kolkata",
		);
		expect(q).toBe("tz=Asia%2FKolkata");
		expect(parseDeviceStatus(new URLSearchParams(q))).toEqual({
			battery: undefined,
			wifi: undefined,
			timezone: "Asia/Kolkata",
		});
	});

	it("leaves out a zone Intl doesn't know", () => {
		expect(
			deviceStatusQuery({ batteryVoltage: null, rssi: null }, "Mars/Base"),
		).toBe("");
		expect(
			parseDeviceStatus(new URLSearchParams("battery=50&tz=Mars/Base")),
		).toEqual({ battery: 50, wifi: undefined });
	});
});
