type LogLevel = "info" | "warn" | "error";

export function auditLog(
  level: LogLevel,
  event: string,
  context: Record<string, unknown> = {}
) {
  const payload = {
    level,
    event,
    at: new Date().toISOString(),
    ...context
  };

  console[level](JSON.stringify(payload));
}
