# Data model and privacy

## Firestore collection
`users/{uid}/results/{resultId}` — one immutable completed test per document.

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion` | integer | Starts at `1`; allows future migration |
| `createdAt` | server timestamp | Authoritative save time |
| `durationSeconds` | integer | Selected duration (15, 30, or 60) |
| `elapsedMs` | integer | Actual active time, bounded by selected duration |
| `grossWpm` | number | Unrounded gross WPM |
| `netWpm` | number | Unrounded net WPM |
| `accuracy` | number | Percentage from 0 to 100 |
| `correctChars` | integer | Correct committed characters |
| `incorrectChars` | integer | Incorrect committed characters |
| `passageId` | string | Identifier of bundled passage |

Do not store raw typed input by default. The passage itself is bundled and can be referenced by ID. Avoid storing email or display name on each result; Firebase Auth owns profile identity. Firestore document IDs should be generated client-side once per result save attempt or otherwise chosen to make retry idempotent.

## Validation
Validate on both client and Firestore rules where possible:
- `durationSeconds` is an allowed duration.
- `elapsedMs` is positive and no greater than selected duration plus a small timer scheduling tolerance.
- scores and counts are finite and non-negative; accuracy is in `[0, 100]`.
- `schemaVersion` is supported and `passageId` is from the known catalog.
- Owner UID is determined by the path and authenticated caller, never a writable field.

Client-side scoring remains authoritative for presentation but should not be treated as fraud-proof analytics. If competitive ranking is ever added, scoring must move to a trusted server and raw inputs or verifiable events must be reconsidered explicitly.

## Security rules intent
```text
match /users/{uid}/results/{resultId} {
  allow read: if request.auth != null && request.auth.uid == uid;
  allow create: if request.auth != null
                && request.auth.uid == uid
                && validResult(request.resource.data);
  allow update, delete: if false;
}
```

This is intent pseudocode, not deployable rules. Implement and validate exact Firestore Rules syntax before deployment. Also deny all unhandled paths by default. Do not use broad `allow read, write: if request.auth != null` rules.

## Progress queries
Query `users/{uid}/results` ordered by `createdAt` descending with a bounded first page for the recent trend. MVP summaries may calculate from the loaded history; if full-history aggregation becomes costly, add pagination or a carefully maintained summary document with explicit consistency rules. Do not scan other users' collections.

## Retention and deletion
MVP exposes no account deletion UI. Before launch, decide whether users need result deletion/account deletion and document the retention behavior. Do not promise deletion until Auth and Firestore deletion paths are implemented.
