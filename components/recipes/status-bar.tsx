import type { DeviceStatus } from "@/lib/display/device-status";

/**
 * A small status bar for the top-right corner of a screen: Wi-Fi bars and the
 * battery with its percentage. Plain shapes and inline styles, so it renders
 * the same in the picture renderer (Satori) and the browser preview.
 * Renders nothing when the device's status is unknown (e.g. a preview).
 */
export function StatusBar({ status }: { status?: DeviceStatus }) {
	if (!status) return null;
	const { battery, wifi } = status;

	return (
		<div
			style={{
				position: "absolute",
				top: 14,
				right: 18,
				display: "flex",
				flexDirection: "row",
				alignItems: "center",
				gap: 18,
			}}
		>
			{wifi !== undefined ? <WifiBars bars={wifi} /> : null}
			{battery !== undefined ? <Battery percent={battery} /> : null}
		</div>
	);
}

function WifiBars({ bars }: { bars: number }) {
	const heights = [8, 13, 18, 24];
	return (
		<div
			style={{ display: "flex", flexDirection: "row", alignItems: "flex-end" }}
		>
			{heights.map((h, i) => (
				<div
					key={h}
					style={{
						width: 9,
						height: h,
						marginLeft: i === 0 ? 0 : 4,
						border: "2px solid black",
						backgroundColor: i < bars ? "black" : "white",
					}}
				/>
			))}
		</div>
	);
}

function Battery({ percent }: { percent: number }) {
	const inner = 34; // width of the inside of the battery, in px
	return (
		<div
			style={{ display: "flex", flexDirection: "row", alignItems: "center" }}
		>
			<div
				style={{
					fontSize: 26,
					marginRight: 8,
					lineHeight: 1,
				}}
			>
				{`${percent}%`}
			</div>
			<div
				style={{
					display: "flex",
					width: inner + 8,
					height: 20,
					border: "2px solid black",
					borderRadius: 3,
					padding: 2,
				}}
			>
				<div
					style={{
						width: Math.round((inner * percent) / 100),
						height: "100%",
						backgroundColor: "black",
					}}
				/>
			</div>
			<div style={{ width: 3, height: 8, backgroundColor: "black" }} />
		</div>
	);
}
