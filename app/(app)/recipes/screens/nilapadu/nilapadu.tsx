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

const front = z.object({
	name: z.string(),
	covered: z.number(),
	total: z.number(),
});

export const dataSchema = z.object({
	date: z.string().default(""),
	topic: z.string().default(""),
	headline: z.string().default(""),
	covered: z.number().default(0),
	total: z.number().default(0),
	lastReport: z.string().default(""),
	fronts: z.array(front).default([]),
	updated: z.string().default(""),
	next: z.string().default(""),
	message: z.string().optional(),
});

type NilapaduData = z.infer<typeof dataSchema>;

type ApiTop = {
	updatedAt: string | null;
	lead: {
		topic: string | null;
		headline: string;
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
	const minutes = Math.max(
		0,
		Math.round((now.getTime() - Date.parse(iso)) / 60_000),
	);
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
	const timeZone = safeTimezone(params.timezone);
	const base = {
		date: new Intl.DateTimeFormat("ml-IN", {
			timeZone,
			day: "numeric",
			month: "long",
			weekday: "long",
		}).format(now),
		next: nextRedraw(now, timeZone),
	};
	try {
		const res = await fetch(API_URL, {
			cache: "no-store",
			signal: AbortSignal.timeout(10_000),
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
			covered: lead.outlets.covered,
			total: lead.outlets.total,
			lastReport: timeAgo(lead.lastReportAt, now),
			fronts: lead.fronts,
			updated: top.updatedAt ? hhmm(new Date(top.updatedAt), timeZone) : "",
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

/** Smaller type for longer headlines, so the whole headline always fits. */
const headlineSize = (text: string) =>
	text.length > 110 ? 26 : text.length > 70 ? 31 : 40;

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
						{data.date}
					</div>
				</Row>
				<div
					className={ML}
					style={{
						display: "flex",
						height: 4,
						backgroundColor: "black",
						marginTop: 6,
					}}
				/>
				<div
					className={ML}
					style={{
						display: "flex",
						height: 1,
						backgroundColor: "black",
						marginTop: 3,
					}}
				/>

				{data.message ? (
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
						{data.message}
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
						<Row style={{ fontSize: 18, marginTop: 4 }}>
							{`${data.total} മാധ്യമങ്ങളിൽ ${data.covered} എണ്ണം റിപ്പോർട്ട് ചെയ്തു`}
							<Dot />
							{`അവസാന റിപ്പോർട്ട് ${data.lastReport}`}
						</Row>
						{/* The empty space goes here, so the fronts sit at the bottom. */}
						<div className={ML} style={{ display: "flex", flexGrow: 1 }} />
						<div
							className={ML}
							style={{ display: "flex", height: 2, backgroundColor: "black" }}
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
					<Row style={{ alignItems: "center", gap: 6 }}>
						<Square filled />
						റിപ്പോർട്ട് ചെയ്തു
						<div className={ML} style={{ display: "flex", width: 10 }} />
						<Square filled={false} />
						ചെയ്തില്ല
					</Row>
					<Row>
						{data.updated ? `പുതുക്കിയത് ${data.updated}` : ""}
						{data.updated && data.next ? <Dot /> : null}
						{data.next ? `അടുത്തത് ${data.next}` : ""}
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
		version: "0.1.0",
		createdAt: "2026-12-06T00:00:00Z",
		updatedAt: "2026-12-06T00:00:00Z",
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
