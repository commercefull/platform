/* eslint-disable @typescript-eslint/no-unused-vars */
import type { HttpHandler, HttpRequest, HttpResponse } from './http';
import winston, { format } from 'winston';
import 'winston-daily-rotate-file';
import path from 'path';
import { stringify } from './strings';
import { getCorrelationId } from './correlationId';
import { trace, context as otelContext } from '@opentelemetry/api';

// Custom TransformableInfo interface
interface TransformableInfo {
  level: string;
  message: unknown;
  [key: string | symbol]: unknown;
  timestamp?: string;
  label?: string;
  metadata?: Record<string, unknown>;
  stack?: string;
  error?: Error;
  context?: string;
  traceId?: string;
  spanId?: string;
  service?: string;
  environment?: string;
  hostname?: string;
  pid?: number;
  application?: string;
  version?: string;
  correlationId?: string;
  [key: `_${string}`]: unknown; // Allow for custom fields prefixed with underscore
}

const { combine, timestamp, printf, errors } = format;

// Format that auto-injects correlationId from AsyncLocalStorage into every log entry
const correlationFormat = format((info: TransformableInfo) => {
  const correlationId = getCorrelationId();
  if (correlationId) {
    info.correlationId = correlationId;
  }
  // Populate traceId/spanId when an OTel SDK is registered — the API package
  // alone is a no-op facade, so this costs nothing until tracing lands.
  const span = trace.getSpan(otelContext.active());
  const spanContext = span?.spanContext();
  if (spanContext) {
    info.traceId = spanContext.traceId;
    info.spanId = spanContext.spanId;
  }
  return info;
})();

// Keys whose values are scrubbed wherever they appear in a logged context —
// matches are case-insensitive and cover suffixes (e.g. `accessToken`,
// `api_key`, `set-cookie`). Query strings inside logged URLs are stripped
// separately since `?token=…`/`?signature=…` leaks via `req.url` logging.
const SENSITIVE_KEY_PATTERN = /(password|token|authorization|cookie|secret|api_?key|credit_?card|cvv|ssn)/i;
const QUERY_STRING_PATTERN = /\?[^\s"']*/g;
const REDACTED = '[REDACTED]';

const redactValue = (value: unknown, depth: number): unknown => {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value === 'string') return value.includes('?') ? value.replace(QUERY_STRING_PATTERN, '?…') : value;
  if (Array.isArray(value)) return value.map(item => redactValue(item, depth + 1));
  if (typeof value === 'object') {
    if (value instanceof Error || value instanceof Date || Buffer.isBuffer(value)) return value;
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactValue(nested, depth + 1);
    }
    return out;
  }
  return value;
};

const redactionFormat = format((info: TransformableInfo) => {
  for (const key of Object.keys(info)) {
    if (key === 'level' || key === 'message' || key === 'timestamp' || key === 'stack') continue;
    info[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redactValue(info[key], 0);
  }
  return info;
})();

const logDir = './logs';
const isDevelopment = process.env.NODE_ENV !== 'production';
const isTestEnv = process.env.JEST_WORKER_ID !== undefined || process.env.NODE_ENV === 'test';
// 12-factor: stdout-only in containers; opt in to file rotation for bare-metal.
const fileLoggingEnabled = isDevelopment ? process.env.LOG_FILE_ENABLED !== '0' : process.env.LOG_FILE_ENABLED === '1';

// Define log levels similar to Monolog.
const levels = {
  error: 0, // Error conditions
  warn: 1,
  info: 2, // Informational messages
  debug: 3, // Debug-level messages
  http: 4, // HTTP requests
} as const;

// Derived from `levels` so the type can never claim a method Winston did not create.
type LogLevel = keyof typeof levels;

// Default level: `info` in production, `debug` in development.
// Never default to `error` — that pushes developers to log everything at `error`
// just to make it visible, which destroys the value of the error log.
const defaultLevel: LogLevel = isDevelopment ? 'debug' : 'info';

// Unified JSON formatter
const jsonFormatter = printf(({ level, message, timestamp, stack, ...meta }: TransformableInfo) => {
  const logEntry: Record<string, unknown> = {
    timestamp,
    level,
    message,
  };

  // Add context if meta object is not empty
  if (Object.keys(meta).length > 0) {
    logEntry.context = meta;
  }

  // Add stack trace if it exists
  if (stack) {
    logEntry.stack = stack;
  }

  return stringify(logEntry);
});

// Create transports array based on environment
const transports: winston.transport[] = [
  // Console transport for all environments
  new winston.transports.Console({
    level: process.env.LOG_LEVEL || defaultLevel,
    format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true }), jsonFormatter),
  } as winston.transports.ConsoleTransportOptions),
];

// Error file transport — enabled unless the process manager already captures stdout
// Skip in test environment to avoid file stream handles keeping workers alive
if (!isTestEnv && fileLoggingEnabled) {
  transports.push(
    new winston.transports.DailyRotateFile({
      level: 'error',
      filename: path.join(logDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '14d',
      format: combine(timestamp(), errors({ stack: true }), jsonFormatter),
    }),
  );
}

// Additional info-level file transport in production only
if (!isDevelopment && fileLoggingEnabled) {
  transports.push(
    new winston.transports.DailyRotateFile({
      level: process.env.LOG_LEVEL || defaultLevel,
      filename: path.join(logDir, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '14d',
      format: combine(timestamp(), errors({ stack: true }), jsonFormatter),
    }),
  );
}

// Create the logger with proper type annotations
const logger: winston.Logger & Record<LogLevel, winston.LeveledLogMethod> = winston.createLogger({
  levels,
  level: process.env.LOG_LEVEL || defaultLevel,
  format: combine(correlationFormat, redactionFormat, timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true }), jsonFormatter),
  defaultMeta: { service: 'commercefull' }, // Add service name to all logs
  transports,
  exitOnError: false, // Do not exit on handled exceptions
}) as winston.Logger & Record<LogLevel, winston.LeveledLogMethod>;

// Dedicated logger for HTTP access logs — always prints regardless of LOG_LEVEL.
const httpAccessLogger = winston.createLogger({
  levels,
  level: 'http', // Accept all levels up to http
  format: combine(correlationFormat, redactionFormat, timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), jsonFormatter),
  defaultMeta: { service: 'commercefull' },
  transports: [
    new winston.transports.Console({
      level: 'http',
      format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), jsonFormatter),
    } as winston.transports.ConsoleTransportOptions),
  ],
});

// HTTP request logger middleware — logs one line per request on response finish.
// Health checks, static assets, and other non-essential routes are skipped.
const IGNORED_PATH_PREFIXES = ['/health', '/favicon.ico', '/assets', '/static', '/socket.io'];

const expressHttpLogger: HttpHandler = (req, res, next) => {
  if (IGNORED_PATH_PREFIXES.some(route => req.path.startsWith(route))) {
    next();
    return;
  }
  const start = Date.now();
  res.on('finish', () => {
    const user = (req as HttpRequest & { user?: { userId?: string; id?: string; type?: string } }).user;
    // Structured access log — `req.path` (no query string) so signed URLs,
    // tokens, and search terms never reach the log stream.
    httpAccessLogger.http('http_request', {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      correlationId: getCorrelationId(),
      userId: user?.userId ?? user?.id,
      surface:
        req.headers['x-requested-with'] === 'XMLHttpRequest' ||
        req.path.startsWith('/api/') ||
        req.headers.accept?.includes('application/json')
          ? 'ajax'
          : 'page',
    });
  });
  next();
};

// Export the logger and httpLogger
export { logger, expressHttpLogger };
