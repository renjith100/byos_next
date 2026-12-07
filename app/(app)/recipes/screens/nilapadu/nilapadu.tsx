import type React from "react";
import { z } from "zod";
import { StatusBar } from "@/components/recipes/status-bar";
import type { DeviceStatus } from "@/lib/display/device-status";
import { HOURLY_SCREENS } from "@/lib/display/hourly-refresh";
import {
	DEFAULT_IMAGE_HEIGHT,
	DEFAULT_IMAGE_WIDTH,
} from "@/lib/recipes/constants";
import type { RecipeDefinition } from "@/lib/recipes/types";
import {
	createScreenProfile,
	type ScreenProfile,
} from "@/lib/trmnl/screen-profile";
import { PreSatori } from "@/utils/pre-satori";

/** Where the lead story comes from (renjith100/nilapadu, /api/top). */
const API_URL =
	process.env.NILAPADU_API_URL ?? "https://nilapadu.vercel.app/api/top";

export const paramsSchema = z.object({
	timezone: z
		.string()
		.default("Asia/Kolkata")
		.describe("IANA time zone name, for the date and times")
		.meta({ title: "Time zone" }),
});

const count = z.number().int().nonnegative();

const front = z.object({
	name: z.string(),
	covered: count,
	total: count,
});

export const dataSchema = z.object({
	// Times stay ISO strings here: the component formats them in the device's
	// time zone (from the picture's address), with `timezone` as the fallback.
	timezone: z.string().default("Asia/Kolkata"),
	now: z.string().default(""),
	topic: z.string().default(""),
	headline: z.string().default(""),
	// The outlet whose headline is shown, and when it published it.
	headlineOutlet: z.string().default(""),
	headlineAt: z.string().default(""),
	covered: count.default(0),
	total: count.default(0),
	lastReportAt: z.string().default(""),
	fronts: z.array(front).default([]),
	updatedAt: z.string().default(""),
	message: z.string().optional(),
});

type NilapaduData = z.infer<typeof dataSchema>;

type ApiTop = {
	updatedAt: string | null;
	lead: {
		topic: string | null;
		headline: string;
		headlineOutlet: string | null;
		// Sent since renjith100/nilapadu#56; optional so an older response still parses.
		headlineAt?: string;
		lastReportAt: string;
		outlets: { covered: number; total: number };
		fronts: { name: string; covered: number; total: number }[];
	} | null;
};

function safeTimezone(value: string): string {
	try {
		new Intl.DateTimeFormat("en-GB", { timeZone: value }).format();
		return value;
	} catch {
		return "Asia/Kolkata";
	}
}

const hhmm = (d: Date, timeZone: string) =>
	new Intl.DateTimeFormat("en-GB", {
		timeZone,
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).format(d);

/** "40 മിനിറ്റ് മുമ്പ്", as Nilapadu's own cards say it. */
export function timeAgo(iso: string, now: Date): string {
	const at = Date.parse(iso);
	if (Number.isNaN(at) || Number.isNaN(now.getTime())) return "";
	const minutes = Math.max(0, Math.round((now.getTime() - at) / 60_000));
	if (minutes < 1) return "ഇപ്പോൾ";
	if (minutes < 60) return `${minutes} മിനിറ്റ് മുമ്പ്`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours} മണിക്കൂർ മുമ്പ്`;
	return `${Math.round(hours / 24)} ദിവസം മുമ്പ്`;
}

/** The next redraw: the screen's minute past the hour, device time. */
function nextRedraw(now: Date, timeZone: string): string {
	const minute = HOURLY_SCREENS.get("nilapadu") ?? 0;
	for (let m = 1; m <= 60; m++) {
		const t = new Date(now.getTime() + m * 60_000);
		if (Number(hhmm(t, timeZone).slice(3)) === minute) return hhmm(t, timeZone);
	}
	return "";
}

// Zero-width spaces some outlets put in headlines: the font has no glyph for
// them. The joiners (U+200C, U+200D) stay, Malayalam needs them.
const clean = (s: string) => s.replace(/[​﻿]/g, "").trim();

export async function getNilapaduData(
	params: z.infer<typeof paramsSchema>,
	now: Date = new Date(),
): Promise<NilapaduData> {
	const base = {
		timezone: safeTimezone(params.timezone),
		now: now.toISOString(),
	};
	try {
		const res = await fetch(API_URL, {
			cache: "no-store",
			// Under the runtime's own 10 s limit, so our message wins.
			signal: AbortSignal.timeout(8_000),
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const top = (await res.json()) as ApiTop;
		if (!top.lead) {
			return dataSchema.parse({ ...base, message: "ഇപ്പോൾ പ്രധാന വാർത്തയില്ല" });
		}
		const { lead } = top;
		return dataSchema.parse({
			...base,
			topic: clean(lead.topic ?? ""),
			headline: clean(lead.headline),
			headlineOutlet: clean(lead.headlineOutlet ?? ""),
			// No stand-in when it's missing: lastReportAt can be another outlet's
			// report, and printing it next to this outlet would be wrong.
			headlineAt: lead.headlineAt ?? "",
			covered: lead.outlets.covered,
			total: lead.outlets.total,
			lastReportAt: lead.lastReportAt ?? "",
			fronts: lead.fronts,
			updatedAt: top.updatedAt ?? "",
		});
	} catch (error) {
		console.error("Nilapadu screen: fetch failed", error);
		return dataSchema.parse({ ...base, message: "നിലപാട് ഇപ്പോൾ ലഭ്യമല്ല" });
	}
}

// Every element names its font: PreSatori gives an element without a
// font-* class the default font (BlockKie), which has no Malayalam. PreSatori
// only sees plain elements, though: the small components below (Row, Front,
// Dot) get BlockKie handed in as a style, so they set their font inline.
const ML = "font-malayalam";
const mlFont = { fontFamily: "malayalam" } as const;

function Row({
	style,
	children,
}: {
	style?: React.CSSProperties;
	children: React.ReactNode;
}) {
	return (
		<div
			className={ML}
			style={{ display: "flex", flexDirection: "row", ...style, ...mlFont }}
		>
			{children}
		</div>
	);
}

/** "·" from Inter: the Malayalam font has no glyph for it. */
const Dot = () => (
	<span style={{ fontFamily: "inter", margin: "0 10px" }}>·</span>
);

/** One square per outlet: filled if it reported the story, hollow if not. */
function Square({ filled }: { filled: boolean }) {
	return (
		<div
			className={ML}
			style={{
				width: 12,
				height: 12,
				border: "2px solid black",
				backgroundColor: filled ? "black" : "white",
			}}
		/>
	);
}

function Front({ name, covered, total }: z.infer<typeof front>) {
	return (
		<div
			className={ML}
			style={{
				display: "flex",
				flexDirection: "column",
				width: 144,
				...mlFont,
			}}
		>
			<div className={ML} style={{ display: "flex", fontSize: 18 }}>
				{name}
			</div>
			<Row style={{ alignItems: "baseline", marginTop: 2 }}>
				<div
					className={ML}
					style={{
						display: "flex",
						fontSize: 34,
						fontWeight: 700,
						lineHeight: 1.1,
					}}
				>
					{String(covered)}
				</div>
				<div
					className={ML}
					style={{ display: "flex", fontSize: 18, marginLeft: 4 }}
				>
					{`/ ${total}`}
				</div>
			</Row>
			<Row style={{ flexWrap: "wrap", gap: 4, width: 128, marginTop: 6 }}>
				{Array.from({ length: total }, (_, i) => (
					<Square key={i} filled={i < covered} />
				))}
			</Row>
			{covered === 0 && total > 0 ? (
				<div
					className={ML}
					style={{
						display: "flex",
						alignSelf: "flex-start",
						fontSize: 17,
						fontWeight: 700,
						border: "2px solid black",
						padding: "0 6px",
						marginTop: 6,
					}}
				>
					മിണ്ടിയില്ല
				</div>
			) : null}
		</div>
	);
}

/**
 * Smaller type for longer headlines, so the whole headline and the outlet
 * line under it fit above the fronts, also when silent fronts show their
 * മിണ്ടിയില്ല box. Tuned by rendering the longest headline in each band on
 * the 800×480 screen.
 */
function headlineSize(text: string): number {
	if (text.length > 170) return 21;
	if (text.length > 110) return 24;
	if (text.length > 70) return 29;
	if (text.length > 45) return 34;
	return 40;
}

export default function Nilapadu({
	width = DEFAULT_IMAGE_WIDTH,
	height = DEFAULT_IMAGE_HEIGHT,
	screen,
	data,
	status,
}: {
	width?: number;
	height?: number;
	screen?: ScreenProfile;
	data: NilapaduData;
	status?: DeviceStatus;
}) {
	const screenProfile = screen ?? createScreenProfile({ width, height });
	// The device's zone (the one the server wakes it by), else the setting.
	const tz = safeTimezone(status?.timezone ?? data.timezone);
	const now = data.now ? new Date(data.now) : new Date();
	const date = new Intl.DateTimeFormat("ml-IN", {
		timeZone: tz,
		day: "numeric",
		month: "long",
		weekday: "long",
	}).format(now);
	const updated =
		data.updatedAt && !Number.isNaN(Date.parse(data.updatedAt))
			? hhmm(new Date(data.updatedAt), tz)
			: "";
	const next = nextRedraw(now, tz);
	const lastReport = timeAgo(data.lastReportAt, now);
	const headlineAgo = timeAgo(data.headlineAt, now);
	// No headline means no usable story (e.g. the runtime gave up waiting and
	// used empty data): say Nilapadu isn't available rather than "0 of 0".
	const message =
		data.message ?? (data.headline ? undefined : "നിലപാട് ഇപ്പോൾ ലഭ്യമല്ല");

	return (
		<PreSatori
			width={screenProfile.logicalWidth}
			height={screenProfile.logicalHeight}
		>
			<div
				className={ML}
				style={{
					position: "relative",
					display: "flex",
					flexDirection: "column",
					width: "100%",
					height: "100%",
					backgroundColor: "white",
					color: "black",
					padding: "14px 28px 12px",
				}}
			>
				<StatusBar status={status} />
				{/* Masthead */}
				<Row style={{ alignItems: "baseline", gap: 14, height: 40 }}>
					<div
						className={ML}
						style={{ display: "flex", fontSize: 30, fontWeight: 700 }}
					>
						നിലപാട്
					</div>
					<div className={ML} style={{ display: "flex", fontSize: 17 }}>
						{date}
					</div>
				</Row>
				<div
					className={ML}
					style={{
						display: "flex",
						height: 4,
						flexShrink: 0,
						backgroundColor: "black",
						marginTop: 6,
					}}
				/>
				<div
					className={ML}
					style={{
						display: "flex",
						height: 1,
						flexShrink: 0,
						backgroundColor: "black",
						marginTop: 3,
					}}
				/>

				{message ? (
					<div
						className={ML}
						style={{
							display: "flex",
							flexGrow: 1,
							alignItems: "center",
							justifyContent: "center",
							fontSize: 30,
							fontWeight: 700,
						}}
					>
						{message}
					</div>
				) : (
					<>
						{data.topic ? (
							<div
								className={ML}
								style={{
									display: "flex",
									fontSize: 18,
									fontWeight: 700,
									marginTop: 16,
								}}
							>
								{data.topic}
							</div>
						) : null}
						<div
							className={ML}
							style={{
								display: "flex",
								fontSize: headlineSize(data.headline),
								fontWeight: 700,
								lineHeight: 1.4,
								marginTop: 6,
							}}
						>
							{data.headline}
						</div>
						{/* Who wrote that headline and when, as text: outlet icons don't print well on the board. */}
						{data.headlineOutlet ? (
							<Row style={{ fontSize: 18, marginTop: 2 }}>
								<span style={{ fontWeight: 700, ...mlFont }}>
									{data.headlineOutlet}
								</span>
								{headlineAgo ? (
									<span style={{ marginLeft: 8, ...mlFont }}>
										{headlineAgo}
									</span>
								) : null}
							</Row>
						) : null}
						<Row style={{ fontSize: 18, marginTop: 4 }}>
							{`${data.total} മാധ്യമങ്ങളിൽ ${data.covered} എണ്ണം റിപ്പോർട്ട് ചെയ്തു`}
							{lastReport ? <Dot /> : null}
							{lastReport ? `അവസാന റിപ്പോർട്ട് ${lastReport}` : ""}
						</Row>
						{/* The empty space goes here, so the fronts sit at the bottom. */}
						<div className={ML} style={{ display: "flex", flexGrow: 1 }} />
						<div
							className={ML}
							style={{
								display: "flex",
								height: 2,
								flexShrink: 0,
								backgroundColor: "black",
							}}
						/>
						<Row style={{ justifyContent: "space-between", marginTop: 10 }}>
							{data.fronts.map((f) => (
								<Front key={f.name} {...f} />
							))}
						</Row>
					</>
				)}

				{/* Footer */}
				<Row
					style={{
						justifyContent: "space-between",
						alignItems: "center",
						fontSize: 14,
						marginTop: 12,
					}}
				>
					{message ? (
						<div className={ML} style={{ display: "flex" }} />
					) : (
						<Row style={{ alignItems: "center", gap: 6 }}>
							<Square filled />
							റിപ്പോർട്ട് ചെയ്തു
							<div className={ML} style={{ display: "flex", width: 10 }} />
							<Square filled={false} />
							ചെയ്തില്ല
						</Row>
					)}
					<Row>
						{updated ? `പുതുക്കിയത് ${updated}` : ""}
						{updated && next ? <Dot /> : null}
						{next ? `അടുത്തത് ${next}` : ""}
					</Row>
				</Row>
			</div>
		</PreSatori>
	);
}

export const definition: RecipeDefinition<
	typeof paramsSchema,
	typeof dataSchema
> = {
	meta: {
		slug: "nilapadu",
		title: "Nilapadu",
		description:
			"Nilapadu's lead story in Malayalam: the headline, and which fronts' outlets reported it and which stayed silent. Redraws at :22 past each hour.",
		published: true,
		tags: ["news", "malayalam", "nilapadu"],
		author: { name: "renjith100", github: "renjith100" },
		category: "display-components",
		version: "0.2.0",
		createdAt: "2026-12-06T00:00:00Z",
		updatedAt: "2026-12-07T00:00:00Z",
	},
	paramsSchema,
	dataSchema,
	getData: async (params) => getNilapaduData(params),
	Component: ({ width, height, screen, data, status }) => (
		<Nilapadu
			width={width}
			height={height}
			screen={screen}
			data={data}
			status={status}
		/>
	),
};
