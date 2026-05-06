import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { auditLog } from "./logger.js";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code = "APP_ERROR"
  ) {
    super(message);
  }
}

export function asyncHandler<T>(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<T>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

export function errorMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Payload invalido.",
      issues: error.issues
    });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      code: error.code,
      message: error.message
    });
  }

  auditLog("error", "unhandled_error", {
    message: error instanceof Error ? error.message : String(error)
  });

  return res.status(500).json({
    code: "INTERNAL_ERROR",
    message: "Erro interno."
  });
}
