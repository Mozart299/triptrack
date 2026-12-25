# Architecture

How TripTrack fits together: where the code runs, where the data lives, and what decides who can see it. Setup steps are in the [README](../README.md) and [SETUP.md](../SETUP.md).

## 1. System context

TripTrack has no API server of its own. The Next.js app talks to Supabase directly, and PostgreSQL Row Level Security (RLS) decides what each user can read and write.

```mermaid
flowchart LR
    subgraph Browser
        CC["Client components<br/>forms · check-in · mark paid"]
    end
    subgraph Next["apps/web · Next.js 16"]
        MW["middleware.ts<br/>refreshes the auth cookie"]
        SC["Server components<br/>dashboard · journeys · activities"]
        CB["/auth/callback<br/>code → session"]
        INV["/invite/accept<br/>service-role client"]
    end
    subgraph Supabase
        AUTH["Supabase Auth"]
        PG[("PostgreSQL<br/>RLS on every user table")]
        EF["Edge Function<br/>send-journey-invite"]
    end
    RS["Resend<br/>email"]

    CC -- "anon key + user JWT" --> PG
    CC -- "functions.invoke" --> EF
    CC --> AUTH
    MW --> AUTH
    SC -- "anon key + cookie session" --> PG
    CB --> AUTH
    INV -- "service role" --> PG
    EF -- "service role" --> PG
    EF --> RS
    AUTH -- "on signup trigger" --> PG
```

| Part | Code | Responsible for |
|---|---|---|
| **Middleware** | `apps/web/src/middleware.ts` | Runs on every page request and calls `auth.getUser()` so an expiring session cookie is refreshed |
| **Server components** | `app/(dashboard)/**/page.tsx` | Read journeys, activities and participants with the user's session. The `(dashboard)` layout redirects to `/login` without one |
| **Client components** | `components/features/*` | Create, edit, delete, check in, and mark paid. They write straight to Supabase with the browser client |
| **Supabase clients** | `lib/supabase/{client,server,admin}.ts` | Browser client, cookie-aware server client, and a service-role client that bypasses RLS |
| **Database** | `supabase-schema.sql`, `supabase/migrations/` | Tables, RLS policies, helper functions and triggers |
| **Edge Function** | `supabase/functions/send-journey-invite` | Checks the caller owns the journey, adds existing users to it, and emails the invitation through Resend |

## 2. Data model

```mermaid
erDiagram
    profiles ||--o{ journeys : owns
    journeys ||--o{ journey_participants : has
    profiles ||--o{ journey_participants : joins
    journeys ||--o{ activities : contains
    profiles ||--o{ activities : "created (user_id)"
    profiles ||--o{ activities : "paid (paid_by)"
    activities ||--o{ activity_participant_costs : "individual split"
    profiles ||--o{ activity_participant_costs : owes
    journeys ||--o{ expenses : has
    journeys ||--o{ settlements : has
    journeys ||--o{ pending_invites : has
```

| Table | Holds |
|---|---|
| `profiles` | One row per user, created by the `on_auth_user_created` trigger when someone signs up |
| `journeys` | Title, destination, dates, owner (`user_id`), `currency` (including UGX) and the destination's `timezone` |
| `journey_participants` | Membership, with `role` `owner` or `participant`. Unique per journey and user |
| `activities` | Schedule, location, category, check-in state, and cost: `estimated_cost`, `cost_split_type` (`equal`, `individual`, `none`), `split_participants`, `paid_by`, `cost_paid` |
| `activity_participant_costs` | Per-person amounts when an activity uses an `individual` split |
| `settlements` | Repayments between two travelers (`from_user`, `to_user`, `amount`) |
| `pending_invites` | Invitations to people without an account yet, with the token used by `/invite/accept` |
| `expenses` | A general expense table. The main cost flow uses activities instead |

## 3. Who can see what

Access is enforced in PostgreSQL, not in the app. Because the browser holds only the public anon key and the user's own JWT, a user who calls Supabase directly gets exactly what the policies allow.

| Table | Read | Write |
|---|---|---|
| `journeys` | Owner or participant | Owner only |
| `journey_participants` | People on the journey | Owner adds and removes |
| `activities` | Owner or participant of the journey | Anyone on the journey creates; the creator or the journey owner edits or deletes |
| `activity_participant_costs` | People on the journey | The activity's creator or the journey owner |
| `settlements` | People on the journey | The payer or the receiver records their own; the owner records any. The recorder or the owner deletes |
| `pending_invites` | Journey owner. Invitees see their own through `get_my_pending_invites()` | Created by the Edge Function; the owner cancels |
| `expenses` | Owner or participant of the journey | Anyone on the journey creates; only the creator edits or deletes |
| `profiles` | Yourself and people you share a journey with | Own `full_name` and `avatar_url` only. `email` is locked because invites look people up by it |

Activities are saved through the `save_activity()` function, which stores the activity and its cost split in one transaction. It runs with the caller's rights, so these policies still apply.

Policies that need to look up membership call `SECURITY DEFINER` helpers such as `is_journey_participant()`. Querying `journey_participants` from inside its own policy would recurse; the helper runs with the definer's rights and breaks the loop.

Two paths bypass RLS with the service-role key, so their checks live in code: the `send-journey-invite` Edge Function and the `/invite/accept` page.

## 4. Inviting someone

```mermaid
sequenceDiagram
    autonumber
    actor O as Journey owner
    participant UI as InviteParticipant
    participant EF as send-journey-invite
    participant PG as PostgreSQL
    participant RS as Resend
    O->>UI: Enter friend's email
    UI->>EF: invoke {journeyId, inviteeEmail} + user JWT
    EF->>PG: Verify the JWT, load the journey
    Note over EF: 401 if not signed in, 403 unless the caller owns the journey
    EF->>PG: Look up profile by email
    alt Already has an account
        EF->>PG: Insert journey_participants (participant)
        EF->>RS: "You've been invited to {trip}" + trip link
    else No account yet
        EF->>PG: Upsert pending_invites (token)
        EF->>RS: "Join TripTrack" + signup link with the token
    end
    EF-->>UI: {userExists, participantAdded, emailId}
```

`/invite/accept?token=…` is the second half of the flow for new users: it looks up the token in `pending_invites`, requires a signed-in user with the invited email, adds them as a participant, and deletes the invite. If they lose the link, the dashboard also lists invites sent to their confirmed email.

## 5. Splitting costs

Balances are computed in `lib/costs.ts` from the activities already loaded. For each activity with a cost:

- **Equal:** divide `estimated_cost` between the people in `split_participants`, in whole cents.
- **Individual:** charge each person the amount in `activity_participant_costs`.
- **Paid or planned:** only activities marked as paid (`cost_paid`) create debts. The rest are shown as planned.
- **Payer:** credit the full cost to `paid_by`, or to the activity's creator on older rows where `paid_by` is empty.

Each person's balance is what they paid, plus repayments they made, minus repayments they received, minus their share. Balances on a journey sum to zero. People removed from the trip stay in the calculation as "Former traveler" while costs involve them. `suggestTransfers()` works out who should pay whom, and marking one as repaid adds a row to `settlements`.

### Activity times

`scheduled_at` is stored as an instant and always entered and shown in the journey's `timezone` (`lib/trip-time.ts`). Older journeys without one use each viewer's timezone until the owner sets it. `set_journey_timezone()` changes it and moves the activities, so 9:00 stays 9:00.

## 6. Known limitations

- **Balances are computed in the app.** There's no database view or function for them, so every page that needs balances repeats the calculation over the loaded rows.
- **Repayments are for the suggested amount.** Partial repayments can't be entered in the app yet.
- **Invites have no rate limit.**
- **Amounts are `NUMERIC(10,2)`.** That covers about UGX 99 million per activity, which is enough for trips but not a general-purpose ledger.
- **No offline support, push notifications or receipt uploads** yet.
