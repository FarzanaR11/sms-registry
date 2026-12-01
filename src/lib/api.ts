/**
 * One error contract for every API route:
 *   { "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": { "email": ["…"] } } }
 * Known failures map to precise HTTP statuses; unknown failures are logged and return a generic 500
 * (internal details never leak to the client).
 */
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}

const UNIQUE_MESSAGES: Record<string, string> = {
  email: "A student with this email already exists.",
  reference: "A payment with this reference has already been recorded.",
  studentId_academicYear: "This student has already been charged for that academic year.",
  code: "That code is already in use.",
};

export function toErrorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: { code: err.code, message: err.message, fields: err.fields } }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      (fields[key] ??= []).push(issue.message);
    }
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Please correct the highlighted fields.", fields } },
      { status: 400 },
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = ([] as string[]).concat((err.meta?.target as string[] | string) ?? []);
      const key = target.join("_");
      const message =
        UNIQUE_MESSAGES[key] ?? UNIQUE_MESSAGES[target[target.length - 1] ?? ""] ?? "This record already exists.";
      const fields = target.length === 1 ? { [target[0]]: [message] } : undefined;
      return NextResponse.json({ error: { code: "CONFLICT", message, fields } }, { status: 409 });
    }
    if (err.code === "P2025") {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Record not found." } }, { status: 404 });
    }
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: { code: "INVALID_REFERENCE", message: "A referenced record does not exist." } },
        { status: 400 },
      );
    }
  }
  console.error("[api] Unhandled error", err);
  return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } }, { status: 500 });
}

type Ctx<P> = { params: Promise<P> };

/** Wrap a route handler so every thrown error becomes a consistent JSON response. */
export function route<P = Record<string, string>>(
  fn: (req: Request, ctx: Ctx<P>) => Promise<Response>,
): (req: Request, ctx: Ctx<P>) => Promise<Response> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return toErrorResponse(err);
    }
  };
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "BAD_JSON", "Request body must be valid JSON.");
  }
}

export function notFound(what: string): never {
  throw new ApiError(404, "NOT_FOUND", `${what} not found.`);
}
