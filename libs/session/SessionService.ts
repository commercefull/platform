/**
 * Session Service — facade over the configured session backend.
 * Postgres (identityUserSession table) by default; Redis when
 * REDIS_URL/REDIS_HOST is configured. See libs/session/index.ts.
 */

import { createSessionBackend } from './createSessionBackend';
import type { CreateSessionInput, SessionBackend, SessionData } from './types';

/** PERF-01: write lastActivityAt at most once per session per this interval. */
const ACTIVITY_WRITE_INTERVAL_MS = 60_000;
const ACTIVITY_MAP_CAP = 10_000;

class SessionServiceClass {
  private readonly backend: SessionBackend = createSessionBackend();
  private readonly activityWriteTimes = new Map<string, number>();

  async createSession(input: CreateSessionInput): Promise<string> {
    return this.backend.createSession(input);
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    return this.backend.getSession(sessionId);
  }

  async updateActivity(sessionId: string): Promise<void> {
    // lastActivityAt is approximate telemetry — throttle the UPDATE so the
    // authenticated hot path does not pay a write per request.
    const now = Date.now();
    const last = this.activityWriteTimes.get(sessionId);
    if (last !== undefined && now - last < ACTIVITY_WRITE_INTERVAL_MS) {
      return;
    }
    this.activityWriteTimes.set(sessionId, now);
    if (this.activityWriteTimes.size > ACTIVITY_MAP_CAP) {
      for (const [id, ts] of this.activityWriteTimes) {
        if (now - ts > ACTIVITY_WRITE_INTERVAL_MS) this.activityWriteTimes.delete(id);
      }
    }
    return this.backend.updateActivity(sessionId);
  }

  async invalidateSession(sessionId: string): Promise<void> {
    this.activityWriteTimes.delete(sessionId);
    return this.backend.invalidateSession(sessionId);
  }

  async invalidateUserSessions(userId: string, userType: string): Promise<void> {
    return this.backend.invalidateUserSessions(userId, userType);
  }

  async cleanupExpiredSessions(): Promise<number> {
    return this.backend.cleanupExpiredSessions();
  }

  async extendSession(sessionId: string, additionalHours: number): Promise<void> {
    return this.backend.extendSession(sessionId, additionalHours);
  }

  async getUserSessions(userId: string, userType: string): Promise<SessionData[]> {
    return this.backend.getUserSessions(userId, userType);
  }
}

export const SessionService = new SessionServiceClass();
