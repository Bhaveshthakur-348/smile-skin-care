/**
 * The one import components use: `import { api } from "@/lib/api"`.
 *
 * NEXT_PUBLIC_API_MODE is inlined at build time, so the unused client is
 * dropped from the bundle by dead-code elimination.
 */
import { httpApi } from "./http";
import { mockApi } from "./mock";
import type { Api } from "./types";

export const IS_MOCK = process.env.NEXT_PUBLIC_API_MODE === "mock";

export const api: Api = IS_MOCK ? mockApi : httpApi;

export { ApiError } from "./types";
export type { Api, BookingRequest } from "./types";
