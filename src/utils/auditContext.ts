import { AsyncLocalStorage } from 'node:async_hooks';

export interface AuditContextValue {
  bypassAudit: boolean;
  actorUid?: string;
}

export const auditStorage = new AsyncLocalStorage<AuditContextValue>();

export function shouldBypassAudit(): boolean {
  return Boolean(auditStorage.getStore()?.bypassAudit);
}

export function runWithAuditContext<T>(ctx: AuditContextValue, fn: () => T): T {
  return auditStorage.run(ctx, fn);
}

export function withoutLogging<T>(fn: () => T, actorUid?: string): T {
  return auditStorage.run({ bypassAudit: true, actorUid }, fn);
}
