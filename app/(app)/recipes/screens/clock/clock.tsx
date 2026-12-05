import { z } from "zod";
import { StatusBar } from "@/components/recipes/status-bar";
import type { DeviceStatus } from "@/lib/display/device-status";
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

// The screen's own settings: shown as a form on the recipe's page.
export const paramsSchema = z.object({
	timezone: z
		.string()
		.default("Asia/Kolkata")
		.describe("IANA time zone name, e.g. Asia/Kolkata")
		.meta({ title: "Time zone" }),
	label: z
		.string()
		.default("India time")
		.describe("Small label under the date; leave empty to hide it")
		.meta({ title: "Label" }),
	hour24: z
		.boolean()
		.default(false)
		.describe("Show 23:42 instead of 11:42 PM")
		.meta({ title: "24-hour clock" }),
});

// What getData hands to the component: the time, already formatted.
export const dataSchema = z.object({
	time: z.string().default("--:--"),
	ampm: z.string().default(""),
	date: z.string().default(""),
	label: z.string().default(""),
});

type ClockData = z.infer<typeof dataSchema>;

function safeTimezone(value: string): string {
	try {
		new Intl.DateTimeFormat("en-GB", { timeZone: value }).format();
		return value;
	} catch {
		return "Asia/Kolkata";
	}
}

// Runs on the server each time the board asks for a picture.
export function getClockData(
	params: z.infer<typeof paramsSchema>,
	now: Date = new Date(),
): ClockData {
	const timeZone = safeTimezone(params.timezone);
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone,
			hour: "numeric",
			minute: "2-digit",
			hour12: !params.hour24,
		})
			.formatToParts(now)
			.map((part) => [part.type, part.value]),
	);
	const hour = params.hour24 ? parts.hour.padStart(2, "0") : parts.hour;
	const date = new Intl.DateTimeFormat("en-GB", {
		timeZone,
		weekday: "long",
		day: "numeric",
		month: "long",
	}).format(now);

	return {
		time: `${hour}:${parts.minute}`,
		ampm: params.hour24 ? "" : (parts.dayPeriod ?? ""),
		date,
		label: params.label,
	};
}

export default function Clock({
	width = DEFAULT_IMAGE_WIDTH,
	height = DEFAULT_IMAGE_HEIGHT,
	screen,
	data,
	status,
}: {
	width?: number;
	height?: number;
	screen?: ScreenProfile;
	data: ClockData;
	status?: DeviceStatus;
}) {
	const screenProfile = screen ?? createScreenProfile({ width, height });
	// In a Mixup the clock gets half the screen or less: smaller digits.
	const small = screenProfile.isHalfScreen;

	return (
		<PreSatori
			width={screenProfile.logicalWidth}
			height={screenProfile.logicalHeight}
		>
			<div className="relative flex flex-col w-full h-full items-center justify-center bg-white text-black">
				{small ? null : <StatusBar status={status} />}
				<div className="flex flex-row items-end">
					<div
						className={`font-inter leading-none ${small ? "text-8xl" : "text-[11rem] 2xl:text-[16rem]"}`}
					>
						{data.time}
					</div>
					{data.ampm ? (
						<div
							className={`font-inter leading-none ml-3 ${small ? "text-3xl mb-2" : "text-5xl mb-5"}`}
						>
							{data.ampm}
						</div>
					) : null}
				</div>
				<div
					className={`font-blockkie mt-6 ${small ? "text-3xl" : "text-5xl"}`}
				>
					{data.date}
				</div>
				{data.label ? (
					<div
						className={`font-blockkie mt-4 ${small ? "text-xl" : "text-2xl"}`}
					>
						{data.label}
					</div>
				) : null}
			</div>
		</PreSatori>
	);
}

export const definition: RecipeDefinition<
	typeof paramsSchema,
	typeof dataSchema
> = {
	meta: {
		slug: "clock",
		title: "Clock",
		description:
			"The current time in large digits, with the weekday and date. Time zone is a setting (default India).",
		published: true,
		tags: ["clock", "time", "configurable"],
		author: { name: "renjith100", github: "renjith100" },
		category: "display-components",
		version: "0.1.0",
		createdAt: "2026-12-05T00:00:00Z",
		updatedAt: "2026-12-05T00:00:00Z",
	},
	paramsSchema,
	dataSchema,
	getData: async (params) => getClockData(params),
	Component: ({ width, height, screen, data, status }) => (
		<Clock
			width={width}
			height={height}
			screen={screen}
			data={data}
			status={status}
		/>
	),
};
