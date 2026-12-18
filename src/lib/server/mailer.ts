/**
 * Email dispatch abstraction prepared for future transactional email provider integration.
 * In non-production only, retains a bounded local preview outbox for controlled testing.
 */

export interface AuthEmailMessage {
  to: string;
  subject: string;
  kind: "email_verification" | "password_reset";
  actionUrl: string;
  token: string;
  expiresAt: string;
  createdAt: string;
}

export interface EmailProvider {
  sendAuthEmail(message: Omit<AuthEmailMessage, "createdAt">): Promise<void>;
}

const MAX_DEV_OUTBOX = 30;
const g = globalThis as unknown as {
  __feathersLocalMailOutbox?: AuthEmailMessage[];
};

function getDevOutbox(): AuthEmailMessage[] {
  if (!g.__feathersLocalMailOutbox) {
    g.__feathersLocalMailOutbox = [];
  }
  return g.__feathersLocalMailOutbox;
}

class LocalEmailProvider implements EmailProvider {
  async sendAuthEmail(message: Omit<AuthEmailMessage, "createdAt">): Promise<void> {
    if (process.env.NODE_ENV === "production") {
      // Production: never store raw tokens in memory or expose them via APIs.
      // Future Phase: Dispatch via configured transactional email provider (SES / Resend / Postmark).
      return;
    }

    const outbox = getDevOutbox();
    outbox.unshift({
      ...message,
      createdAt: new Date().toISOString(),
    });
    if (outbox.length > MAX_DEV_OUTBOX) {
      outbox.length = MAX_DEV_OUTBOX;
    }
  }
}

const provider: EmailProvider = new LocalEmailProvider();

export function getEmailProvider(): EmailProvider {
  return provider;
}

export function listDevAuthOutbox(email?: string): AuthEmailMessage[] {
  if (process.env.NODE_ENV === "production") {
    return [];
  }
  const normalized = email?.trim().toLowerCase();
  const outbox = getDevOutbox();
  return normalized
    ? outbox.filter((m) => m.to.toLowerCase() === normalized)
    : [...outbox];
}

export function clearDevAuthOutbox(): void {
  if (process.env.NODE_ENV === "production") return;
  if (g.__feathersLocalMailOutbox) {
    g.__feathersLocalMailOutbox.length = 0;
  }
}
