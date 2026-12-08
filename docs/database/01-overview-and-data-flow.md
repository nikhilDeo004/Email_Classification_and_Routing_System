# 01 · Overview and data flow

← [Guide home](README.md) · Next → [02 Tables and relationships](02-tables-and-relationships.md)

## 1. Who reads and writes

![Architecture](images/architecture.svg)

The same picture, animated: [`Videos/HopMail_Code_Flow_1_System_Map.mp4`](../../Videos/HopMail_Code_Flow_1_System_Map.mp4) (2:33).

| Process | Started by | Writes | Code |
|---|---|---|---|
| **API** | `uvicorn app.main:app` | Everything a user does: sign-up, setup, approvals, corrections, settings, invites, read/star, website contact messages | `app/api/v1/*` → `app/services/*` |
| **Worker** | `python -m app.worker.main` | Mail rows, analysis results, forwards, retries, alert e-mails, digests, job progress, cleanup | `app/worker/*` |
| **Alembic** | `python -m alembic upgrade head` | Table structure only | `backend/alembic/versions/*` |
| **Scripts** | manual | First Admin, default settings, demo data | `backend/scripts/*` |

Both processes share **one MySQL database**. They never call each other; the database is the hand-off point
(e.g. the API queues an `analysis_jobs` row, the worker picks it up).

## 2. Sessions and transactions

```mermaid
flowchart LR
    R[HTTP request] --> G["get_db()<br/>new Session"]
    G --> S[route → service]
    S -->|"db.commit()"| M[(MySQL)]
    S -->|exception| X["rollback<br/>nothing saved"]
    G -. finally .-> C["session.close()"]
```

- `app/db/session.py`: `pool_pre_ping=True`, `pool_recycle=1800`, `autoflush=False`, `expire_on_commit=False`.
- **API:** one session per request (`Depends(get_db)`). A service commits once at the end of a logical action.
- **Worker:** each job opens its own `SessionLocal()` and commits in small steps, so one bad mail cannot undo the rest of a batch.
- Rule: *write the record first, do the risky external call second, record the outcome third.* (Pending mail row → analysis → forward.)

## 3. Conventions used by every table

| Convention | Detail |
|---|---|
| **Times** | Naive **UTC** `DATETIME` from `utcnow()` (`app/db/types.py`). Convert to the company's `clients.timezone` only for display and day-range filters. |
| **Ids** | `INT` autoincrement; high-volume tables (`email_logs`, `notifications`, `mail_feedback`, `refresh_tokens`, logs) use `BIGINT` (`BigIntPK`, falls back to `INTEGER` on SQLite tests). |
| **Enums** | MySQL `ENUM` columns. Allowed values live in `app/core/constants.py`. |
| **Secrets** | Never stored in plain text: passwords → bcrypt `password_hash`; OTP / reset / refresh / invite tokens → SHA-256 hash; Gmail OAuth token → Fernet-encrypted `clients.mail_token_enc`. |
| **Mail content** | **Bodies are never stored.** Only headers (subject, sender, dates, ids) and the AI result. The body is read from Gmail when needed. |
| **Overrides** | AI value and human value are separate columns. Final = `COALESCE(override, ai_value)`. |
| **Soft links** | Some ids have no FK (listed in [02](02-tables-and-relationships.md#soft-links)) to avoid circular FKs or to keep logs after a row is deleted. |
| **Deletes** | Rare. Users/heads are deactivated (`is_active=0`); invites become `Revoked`/`Expired`. Hard deletes only for expired tokens (cleanup) and cascades from a parent. |

## 4. Life of a company

```mermaid
stateDiagram-v2
    [*] --> Pending: POST /auth/signup
    Pending --> Pending: setup + connect Gmail
    Pending --> Active: Admin approves (Gmail must be connected)
    Pending --> Denied: Admin rejects
    Denied --> Pending: setup sent again
    Active --> Suspended: Admin suspends
    Suspended --> Active: Admin restores
    Active --> Denied: Admin revokes
```

`clients.status` gates everything: **only `Active` clients are polled**, forwarded and retried. Details: [flows/1-onboarding](flows/1-onboarding.md).

## 5. Life of a mail

```mermaid
flowchart LR
    A[Gmail INBOX] -->|poll| B["email_logs<br/>analysis=Pending"]
    B -->|analyze| C["analysis=Done<br/>dept, sentiment, importance"]
    C -->|forward| D{"routing_status"}
    D -->|Sent| E[Department inbox]
    D -->|General| F[Stays in main inbox]
    D -->|Failed| G[forward_retry every 5 min]
    C --> N[notifications]
    C --> H[Review queue<br/>needs_review=1]
    H -->|correct| I["overrides + mail_feedback"]
```

| Status column | Values | Meaning |
|---|---|---|
| `analysis_status` | Pending → Done / Failed / Skipped | AI step. *Skipped* = no active profile. |
| `routing_status` | General / Sent / Failed | Forward step. *General* = no department, nothing to send. |
| `needs_review` | 0 / 1 | Low confidence, no department, or classifier disagreement. Cleared by a human action. |

Details: [flows/2-mail-pipeline](flows/2-mail-pipeline.md).

## 6. Worker schedule

| Job | Every | Tables touched |
|---|---|---|
| `gmail_poll` | `poll_interval_seconds` (default 15 s, min 5 s) | `clients`, `email_logs`, `llm_usage_logs`, `notifications`, `error_logs` |
| `refresh_poll_interval` | 60 s | `settings` (read) |
| `notification_email_delivery` | 30 s | `notifications` |
| `reanalysis` | 30 s (first after 10 s) | `analysis_jobs`, `email_logs`, `error_logs` |
| `forward_retry` | 5 min (first after 1 min) | `email_logs`, `error_logs` |
| `notification_digest` | hourly | `notification_prefs`, `notifications` |
| `expired_record_cleanup` | daily 03:15 (server local time) | `dept_head_invites`, `users`, `password_reset_tokens`, `refresh_tokens` |
| `error_log_cleanup` | hourly (first at start) | `error_logs`: deletes rows older than yesterday (Asia/Kolkata) |

On start the worker moves reanalysis jobs stuck in `Running` back to `Queued`. Details: [flows/8-background-jobs](flows/8-background-jobs.md).
