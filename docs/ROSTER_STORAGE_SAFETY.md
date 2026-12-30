# Roster storage consistency — review before any change

This is a design note, not an implemented transaction or a promise that data
can be recovered after every failure. The current app remains unchanged.

## What happens today

A roster import reads and writes three separate localStorage keys:
`crewAssist.upcoming`, `crewAssist.allFlights` and `crewAssist.dutyDays`.
Each affected store is read strictly before its write; a failed or corrupt
read will not be replaced by an empty store. Each write is read back for
verification. A failed read or write sets `rosterStorageError` on that import,
shows a warning and prevents earnings-removal choices in that import's review.
The other stores may nevertheless have been updated. That error flag belongs to
the in-memory import; there is no durable incomplete-import marker after a
reload. It is not safe to claim all-or-nothing behavior.

The test matrix confirms that the six simulated thrown/silent write failures
can be retried from the *actual partial state*: all three sample stores then
agree for the imported month, the unrelated future month is retained and
saved earnings are unchanged. It does not prove recovery if failures persist,
if the page closes midway, or if another tab writes concurrently. Background
expiry also updates the upcoming store and removes expired menu caches. Full
backup/restore separately reads and writes the same roster keys and has its
own verified rollback and recovery path. A roster solution cannot ignore these
other writers, older open pages or backups.

## Possible directions, none approved or implemented here

1. **Durable incomplete marker.** Persist a marker before writing and clear it
   only after verification; on reopen explain that re-import may be needed.
   This can improve visibility, but does not undo a partial update. If marker
   storage itself is unavailable, writes must not begin. A marker may become
   stale or unreadable; its absence is not proof of consistency, particularly
   with older pages that do not use it.
2. **Snapshot and best-effort rollback.** Read and retain all original values,
   compute replacements, verify each write and try to restore on failure.
   This may reduce partial updates but rollback can itself fail, and a second
   tab or background sweep can update a key after the snapshot. Blind rollback
   could then erase a newer legitimate update. Crash/close can interrupt any
   step. This is not an atomic transaction.
3. **New consolidated storage format.** A single record could make the roster
   update atomic at one storage-key boundary, but would require migration,
   backward compatibility, backup/restore and all readers/writers to be
   designed together. Older tabs and cached versions may continue writing the
   old keys; switching formats without a compatibility plan risks divergence.

A combination may be appropriate, but adding a marker or lock alone cannot
provide cross-tab atomicity. Browser storage facilities and quota/availability
vary. Do not overwrite unknown values, assume a successful rollback without
verification, delete old data for a migration, or silently replace one
failure mode with another. Preserve the existing calendar, next-flight,
reconciliation, explicit removal and menu-cleanup semantics unless separately
approved.

## Minimum evidence for a proposal

- Map every roster reader and writer, including expiry, restore, open older
  pages and service-worker upgrades; specify single-tab and multi-tab behavior.
- Simulate absent/corrupt stores, thrown and silently refused reads/writes,
  failure while creating/clearing any marker, failed rollback, quota pressure,
  process interruption after each step and reopening with a stale marker.
- Test independent tab changes, expiration and restore interleavings without
  deleting a newer value; describe unsupported browsers and unavoidable races.
- Preserve old/future months and saved earnings, make warnings honest, retain
  explicit removal review and prove retries with real and synthetic rosters.
- Verify backup export, restore and mixed-version/offline upgrades; keep recovery
  copies available if a rollback cannot be verified. Test on a real device
  before describing phone behavior as verified.
- Review the data migration and recovery plan separately before changing the
  shipping persistence format. Keep the change independently revertible.
