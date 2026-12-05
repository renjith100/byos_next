/**
 * The device's battery and Wi-Fi, for a status bar drawn into the picture.
 *
 * The device reports them with each /api/display request (Battery-Voltage and
 * RSSI headers), not with the picture request. So /api/display adds them to
 * the picture's address (`battery=87&wifi=3`) and the picture route reads
 * them back from there.
 */
export type DeviceStatus = {
	/** Estimated charge, 0-100. */
	battery?: number;
	/** Signal strength as 0-4 bars. */
	wifi?: number;
};

// Same range as estimateBatteryLife in utils/helpers.ts: a linear estimate.
const V_EMPTY = 3.6;
const V_FULL = 4.2;

export function batteryPercent(voltage: number): number | undefined {
	if (!Number.isFinite(voltage) || voltage <= 0) return undefined;
	const pct = ((voltage - V_EMPTY) / (V_FULL - V_EMPTY)) * 100;
	return Math.round(Math.max(0, Math.min(100, pct)));
}

/** RSSI in dBm to 0-4 bars (-55 or better is full). */
export function wifiBars(rssi: number): number | undefined {
	if (!Number.isFinite(rssi) || rssi >= 0) return undefined;
	if (rssi >= -55) return 4;
	if (rssi >= -67) return 3;
	if (rssi >= -75) return 2;
	if (rssi >= -85) return 1;
	return 0;
}

/** From the device's request headers to query parameters for the picture. */
export function deviceStatusQuery(headers: {
	batteryVoltage: string | null;
	rssi: string | null;
}): string {
	const params = new URLSearchParams();
	const battery = batteryPercent(
		Number.parseFloat(headers.batteryVoltage ?? ""),
	);
	const wifi = wifiBars(Number.parseInt(headers.rssi ?? "", 10));
	if (battery !== undefined) params.set("battery", String(battery));
	if (wifi !== undefined) params.set("wifi", String(wifi));
	return params.toString();
}

/** From the picture's query parameters back to a status (or undefined). */
export function parseDeviceStatus(
	searchParams: URLSearchParams,
): DeviceStatus | undefined {
	const read = (name: string, max: number) => {
		const raw = searchParams.get(name);
		if (raw === null) return undefined;
		const n = Number.parseInt(raw, 10);
		return Number.isNaN(n) ? undefined : Math.max(0, Math.min(max, n));
	};
	const battery = read("battery", 100);
	const wifi = read("wifi", 4);
	if (battery === undefined && wifi === undefined) return undefined;
	return { battery, wifi };
}
