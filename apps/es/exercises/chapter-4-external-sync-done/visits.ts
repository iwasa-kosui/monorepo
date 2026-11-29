import type { DatabaseSync } from 'node:sqlite';
import * as z from 'zod/mini';
import { withTransaction } from './db.ts';

const ExternalCancellationMessage = z.object({
  visitId: z.string(),
  operatedAt: z.iso.datetime(),
  reason: z.string(),
});
export type ExternalCancellationMessage = z.infer<typeof ExternalCancellationMessage>;

const completedVisitError = '診察が終わった来院はキャンセルできません';

export const reserveVisit = (db: DatabaseSync, input: { visitId: string; petName: string }): void => {
  db.prepare(`INSERT INTO visits (id, pet_name, status) VALUES (?, ?, 'reserved')`).run(input.visitId, input.petName);
};

export const checkInVisit = (db: DatabaseSync, input: { visitId: string }): void => {
  db.prepare(`UPDATE visits SET status = 'checked_in' WHERE id = ?`).run(input.visitId);
};

export const completeVisit = (db: DatabaseSync, input: { visitId: string }): void => {
  db.prepare(`UPDATE visits SET status = 'completed' WHERE id = ?`).run(input.visitId);
};

const recordEvent = (
  db: DatabaseSync,
  input: { eventName: string; payload: unknown; targetId: string; targetType: string; targetState: unknown },
): void => {
  db.prepare(`
    INSERT INTO business_events (event_at, event_name, payload, target_id, target_type, target_state)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    new Date().toISOString(),
    input.eventName,
    JSON.stringify(input.payload),
    input.targetId,
    input.targetType,
    JSON.stringify(input.targetState),
  );
};

const cancelInTransaction = (
  db: DatabaseSync,
  input: { visitId: string; reason: string; operatedBy: string },
  importRequestId?: string,
): void => {
  const visit = db.prepare(`SELECT status FROM visits WHERE id = ?`).get(input.visitId);
  if (visit === undefined) {
    throw new Error('来院が見つかりません');
  }
  if (visit.status === 'completed') {
    throw new Error(completedVisitError);
  }
  db.prepare(`UPDATE visits SET status = 'cancelled' WHERE id = ?`).run(input.visitId);
  const cancelled = db.prepare(`SELECT * FROM visits WHERE id = ?`).get(input.visitId);
  recordEvent(db, {
    eventName: 'VisitCancelled',
    payload: { reason: input.reason, operatedBy: input.operatedBy, importRequestId },
    targetId: input.visitId,
    targetType: 'Visit',
    targetState: cancelled,
  });
};

export const cancelVisit = (db: DatabaseSync, input: { visitId: string; reason: string; operatedBy: string }): void => {
  withTransaction(db, () => {
    cancelInTransaction(db, input);
  });
};

export const importExternalCancellation = (db: DatabaseSync, received: unknown): void => {
  const importRequestId = crypto.randomUUID();
  const record = (eventName: string, payload: unknown, status: 'created' | 'applied' | 'rejected'): void => {
    recordEvent(db, {
      eventName,
      payload,
      targetId: importRequestId,
      targetType: 'ImportRequest',
      targetState: { status },
    });
  };

  withTransaction(db, () => {
    record('ImportRequestCreated', received, 'created');
  });

  withTransaction(db, () => {
    const parsed = ExternalCancellationMessage.safeParse(received);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join('、');
      record('ImportRequestRejected', { reason: `届いた内容を検証できません（${fields}）` }, 'rejected');
      return;
    }
    const message = parsed.data;
    const visit = db.prepare(`SELECT status FROM visits WHERE id = ?`).get(message.visitId);
    if (visit === undefined) {
      record('ImportRequestRejected', { reason: '来院が見つかりません' }, 'rejected');
      return;
    }
    if (visit.status === 'completed') {
      record('ImportRequestRejected', { reason: completedVisitError }, 'rejected');
      return;
    }
    cancelInTransaction(
      db,
      { visitId: message.visitId, reason: message.reason, operatedBy: '予約サイト' },
      importRequestId,
    );
    record('ImportRequestApplied', { visitId: message.visitId }, 'applied');
  });
};

export const findImportRecords = (
  db: DatabaseSync,
): {
  visitId: string | null;
  petName: string | null;
  operatedAt: string | null;
  receivedAt: string;
  cancelReason: string | null;
  result: 'applied' | 'rejected';
  rejectedReason: string | null;
}[] =>
  db.prepare(`
    SELECT
      created.payload ->> '$.visitId' AS visitId,
      visits.pet_name AS petName,
      created.payload ->> '$.operatedAt' AS operatedAt,
      created.event_at AS receivedAt,
      created.payload ->> '$.reason' AS cancelReason,
      CASE outcome.event_name
        WHEN 'ImportRequestApplied' THEN 'applied'
        ELSE 'rejected'
      END AS result,
      outcome.payload ->> '$.reason' AS rejectedReason
    FROM business_events AS created
    JOIN business_events AS outcome
      ON outcome.target_type = 'ImportRequest'
      AND outcome.target_id = created.target_id
      AND outcome.event_name IN ('ImportRequestApplied', 'ImportRequestRejected')
    LEFT JOIN visits ON visits.id = created.payload ->> '$.visitId'
    WHERE created.event_name = 'ImportRequestCreated'
    ORDER BY created.event_id
  `).all() as {
    visitId: string | null;
    petName: string | null;
    operatedAt: string | null;
    receivedAt: string;
    cancelReason: string | null;
    result: 'applied' | 'rejected';
    rejectedReason: string | null;
  }[];

export const findUnappliedImports = (
  db: DatabaseSync,
): {
  visitId: string | null;
  petName: string | null;
  operatedAt: string | null;
  receivedAt: string;
  cancelReason: string | null;
  rejectedReason: string;
}[] =>
  db.prepare(`
    SELECT
      created.payload ->> '$.visitId' AS visitId,
      visits.pet_name AS petName,
      created.payload ->> '$.operatedAt' AS operatedAt,
      created.event_at AS receivedAt,
      created.payload ->> '$.reason' AS cancelReason,
      rejected.payload ->> '$.reason' AS rejectedReason
    FROM business_events AS created
    JOIN business_events AS rejected
      ON rejected.event_name = 'ImportRequestRejected'
      AND rejected.target_id = created.target_id
    LEFT JOIN visits ON visits.id = created.payload ->> '$.visitId'
    WHERE created.event_name = 'ImportRequestCreated'
    ORDER BY created.event_id
  `).all() as {
    visitId: string | null;
    petName: string | null;
    operatedAt: string | null;
    receivedAt: string;
    cancelReason: string | null;
    rejectedReason: string;
  }[];
