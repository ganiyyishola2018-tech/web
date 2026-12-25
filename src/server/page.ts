import { notFound } from "next/navigation";
import { pgCode } from "./db";
import { AppError } from "./errors";
/** For pages: a missing or forbidden record becomes the not-found page. */
export async function or404<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) { if ((e instanceof AppError && e.status === 404) || pgCode(e) === "22P02") notFound(); throw e; }
}
