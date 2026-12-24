# AI Context — Bijli Dost

> Single source of truth for building **Bijli Dost** (Hack Day Karachi | Power at Home).
> Always follow these constraints. Do not invent features outside this scope.

## 1. Product Overview

**Bijli Dost** is a mobile-first web app with one home dashboard presenting three clear modules:

1. **Bijli Dost** — Scan and verify electricity bills, see simple Urdu explanations (with optional Urdu voice playback), monitor meter usage and monthly forecasts, and ask bill-aware questions.
2. **GridWatch** — Submit local electricity issue reports, collect five distinct community confirmations, and view resident-submitted restoration updates.
3. **Appliance Consumption** — Enter household appliances and usage details to calculate estimated monthly units, rank appliances, and identify the largest contributor.

*(Avoid duplicate work: the original Bijli Dost appliance tool and the Appliance Consumption module must share one screen and one calculation engine.)*

## 2. Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** JavaScript **only** (no TypeScript — use `.js`/`.jsx` for UI, logic, and route handlers)
- **Styling:** Tailwind CSS
- **Community Data & Auth:** Firebase (Anonymous Authentication + Cloud Firestore + Firestore Security Rules)
- **AI:** `@google/genai` (Google GenAI SDK) via Next.js server route handlers only
- **Charts:** Recharts (bill history and appliance consumption charts where needed)
- **Local Persistence:** Browser local state / `localStorage` for non-sensitive draft inputs or appliance entries only

## 3. Non-Negotiable Engineering & Safety Rules

- **Calculations in plain JS:** All bill, unit, meter, and appliance arithmetic must live in plain, testable JavaScript functions. **Gemini never calculates.** It may only extract visible values or explain already-calculated results.
- **Server-side API key:** `GEMINI_API_KEY` stays strictly on the server (e.g., `.env.local`). Never expose it via a `NEXT_PUBLIC_` variable or client bundle.
- **Never guess missing values:** Return `null` for missing or unreadable bill fields. Show uncertain fields to the user in editable inputs for confirmation before running calculations. Always provide a manual entry fallback.
- **Strict privacy:** Never store or display bill photos (do not retain images after processing), customer names, home addresses, account numbers, meter numbers, QR contents, or other personal identifiers. Do not send personal identifiers or original bill images to the Q&A assistant.
- **Truthful wording & estimates:** Never invent tariff rates, taxes, meter readings, or bill details. If a required verified value is missing, show that the estimate is unavailable. Clearly label calculated values and appliance outputs as *estimates* (not measured units) and explain what is excluded. Do not show rupee savings unless a verified applicable tariff and all required bill components are provided.
- **Honest community wording:** GridWatch community reports are **user-submitted signals, not official K-Electric complaints or verified supply data**. Display this distinction clearly in the UI.
- **No out-of-scope tech or features:**
  - No maps, live outage map, heatmap, or map pins
  - No GPS / geolocation
  - No push notifications
  - No repeated-incident prediction
  - No smart-plug / smart-meter integration
  - No automatic appliance detection
  - No time-of-day electricity analysis, extra simulator, or automatic "waste detection"
  - No Supabase
  - No separate custom backend (Firebase handles shared GridWatch data; Next.js route handlers handle server-side Gemini calls)

## 4. UI / UX Standards

- Mobile-first layout designed for one-handed phone use
- Large, tappable buttons and minimal inputs per screen
- Clear loading, empty, and error states on every action
- Proper Urdu right-to-left (`dir="rtl"`) rendering and readable typography
- Clear disclaimers on estimates, community reports, and unverified information

## 5. Module Specifications

### Module 1: Bijli Dost (Core)
- **A. Understand (Scan & Verify):** Upload/capture JPG or PNG bill image -> Next.js server route calls Gemini vision -> extract visible fields (`billingMonth`, `unitsConsumed`, `amountDue`, `dueDate`, meter readings when visible). Missing/unreadable = `null`. Editable confirmation form + manual fallback. Discard image after processing.
- **B. Explain:** Show confirmed units, amount due, billing month, and due date. Compare with previous month only if previous data exists. Compute unit and percentage changes in plain JS; use Gemini to explain results in simple Urdu. Frame causes as *possibilities*, not facts.
- **C. Speak (Urdu Voice):** Listen control (play, pause/stop, loading/error states) for the already-generated Urdu explanation. Check current official Gemini TTS documentation and supported Urdu options before implementing. Always keep written Urdu explanation visible and usable if voice is unavailable.
- **D. Monitor (Smart Unit Monitor):** Inputs: previous meter reading, today's reading, days elapsed, billing-cycle length, optional planning target. Formulas (plain JS, validated inputs):
  - `usedUnits = todayReading - previousReading`
  - `dailyAverage = usedUnits / daysElapsed`
  - `projectedUnits = dailyAverage * cycleDays`
  - Validate invalid/decreasing readings and handle completed billing cycles separately.
- **E. Ask (Bill-Aware Assistant):** Typed questions in Urdu or English about confirmed bill values and usage. Send minimum confirmed data only (no identifiers, no bill image). Must state clearly when supplied data does not support an answer.
- **F. Save:** Reuse the shared Appliance Consumption screen and calculation engine (no duplicate calculator).
- **G. Optional — Compare Two Bills:** Only if time remains after all core modules work. Missing fields show "not available".

### Module 2: GridWatch
- **Single required screen:** Simple incident list (groupable/filterable by area and problem type) + short **Report a Problem** form. No map view.
- **Report fields:** Area (simple list or text — no house address), problem type (`Power outage`, `Low voltage`, `High voltage`, `Frequent interruption`, `Other`), optional short description, automatic timestamp.
- **Firestore structure:**
  - `incidents/{incidentId}` — `area`, `issueType`, `description`, `createdAt`, `status`, `createdByUid`
  - `incidents/{incidentId}/confirmations/{uid}` — `createdAt` (document ID = Firebase UID)
  - `incidents/{incidentId}/restorationUpdates/{uid}` — `createdAt` (document ID = Firebase UID)
- **Five-person confirmation rule:** Original reporter creates confirmation #1. Other residents tap **Same problem here** to create a confirmation keyed by their Firebase UID (repeat taps cannot inflate count). When distinct count reaches **5**, status becomes `Community-confirmed`.
- **Restoration updates:** Residents tap **Electricity restored for me** (keyed by UID). Show restoration count and latest timestamp. A single resident's update must not falsely imply official area-wide restoration.
- **Status labels:** `Active`, `Community-confirmed`, `Restoration reported`, `Resident-reported resolved` (resident updates only, not official utility confirmation).
- **Security rules:** Anonymous auth required; users can only create/write documents under their own UID; do not trust client-editable counters.
- **Offline fallback:** Seeded demo reports if internet access is unavailable.

### Module 3: Appliance Consumption
- **Inputs per appliance:** Name (with quick presets: AC, Refrigerator, Fan, Light, TV, Iron), quantity, power rating (Watts, editable assumption), usage per day (hours/day).
- **Formula (plain JS):**
  - `monthlyUnits = (watts * quantity * hoursPerDay * 30) / 1000`
- **Reference example:** `(1200 * 1 * 5 * 30) / 1000 = 180` estimated monthly units. Illustrative set total: AC (180), Refrigerator (45), Fans (36), Lights (18), TV (12) = `291`.
- **Output:** Sorted highest to lowest, simple ranked list + Recharts bar chart, and one clear insight sentence: *"Your [appliance] contributes the largest share of your estimated appliance consumption."*
- **Truthful wording:** Say "estimated monthly units" (not "measured units") and "largest share of estimated appliance consumption" (not "confirmed electricity waste").
