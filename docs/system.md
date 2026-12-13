# BuildBoard — Full System Design Document (`system.md`)

This document provides the complete system architecture, domain modeling, component hierarchy, security threat model, and production migration blueprint for **BuildBoard**.

---

## Table of Contents
1. [Executive System Summary](#1-executive-system-summary)
2. [High-Level Architectural Architecture](#2-high-level-architectural-architecture)
3. [Domain Data Model & Schemas](#3-domain-data-model--schemas)
4. [Component Hierarchy & UI Topology](#4-component-hierarchy--ui-topology)
5. [Recommendation & Matching Algorithm Specification](#5-recommendation--matching-algorithm-specification)
6. [Security Architecture & Threat Model](#6-security-architecture--threat-model)
7. [Production Backend Migration Blueprint (MySQL + REST API)](#7-production-backend-migration-blueprint-mysql--rest-api)
8. [Performance & Scalability Characteristics](#8-performance--scalability-characteristics)

---

## 1. Executive System Summary

BuildBoard is a specialized peer-testing and product-critique network designed for indie hackers, early-stage founders, and technical beta testers. 

### Core System Philosophy
- **High-Signal Feedback over Upvotes**: The architecture rejects vanity counters and leaderboard algorithms in favor of a closed-loop testing protocol.
- **Explainable Matching**: Instead of non-deterministic AI agents, the platform employs deterministic tag and attribute vector matching with transparent scoring reasons.
- **Server-Backed Cloud Persistence**: All domain state (users, profiles, products, enrollments, feedback, problems, comments, notifications, and binary image media) is persisted server-side in TiDB Cloud (MySQL 8-compatible) behind a hardened Express 5 REST API.

---

## 2. High-Level Architectural Architecture

BuildBoard follows a **Modular Three-Tier Client Architecture with Redux Toolkit**:

```
+---------------------------------------------------------------------------------------+
|                                    PRESENTATION LAYER                                 |
|                                                                                       |
|   React 19 (JSX)  •  React Router ^8.4.0  •  Tailwind CSS v4 Engine  •  Motion React  |
|   - 15 Route Pages (/explore, /products/:id, /builder/dashboard, /problems, etc.)     |
|   - Redux Toolkit integration via useAppSelector and useAppDispatch                   |
|   - Fine-grained re-render optimization with memoized selectors (createSelector)      |
+---------------------------------------------------------------------------------------+
                                           │
                                           ▼
+---------------------------------------------------------------------------------------+
|                                  STATE & BUSINESS LAYER                               |
|                                                                                       |
|   Redux Toolkit Store (<Provider store={store}> via src/store/):                      |
|   - productsSlice: products catalog, views count, search/tag filters, async thunks    |
|   - problemsSlice: problem validation, signups, nested comment threads, solutions     |
|   - feedbackSlice: critiques, builder replies, helpful endorsements, recognition pts  |
|   - enrollmentsSlice: prototype access gate, time-tiered reminder dismissals          |
|   - notificationsSlice: real-time in-app notifications & unread counter               |
|   - profilesSlice: user profiles by email, active profile, public profile lookups     |
|   - uiSlice: explore layout mode (grid/list), active modals, global toasts            |
|                                                                                       |
|   Hierarchical Provider Context Tree (src/main.jsx):                                  |
|   <Provider store={store}>                                                            |
|     └─► <BrowserRouter>                                                               |
|           └─► <ThemeProvider> (Dark/light mode root class & CSS variables)            |
|                 └─► <AuthProvider> (Firebase Auth session + Express API sync)         |
|                       └─► <DemoDataProvider> (Redux facade preserving backward compat)|
|                             └─► <App />                                               |
+---------------------------------------------------------------------------------------+
                                           │
                    ┌──────────────────────┴──────────────────────┐
                    ▼                                             ▼
+---------------------------------------+     +---------------------------------------+
|        CLIENT PERSISTENCE LAYER       |     |         BACKEND API & DATABASE        |
|                                       |     |                                       |
|   Browser Local State:                |     |   Node.js / Express 5 API (:3001):    |
|   - UI theme & dismissal preferences  |     |   - Helmet, strict CORS & rate limits |
|   - Firebase Auth session persistence |     |   - Firebase Admin token verification |
|   - Redux Toolkit normalized cache    |     |   - Products, problems, feedback,     |
|                                       |     |     enrollments, notifications, media |
|                                       |     |                                       |
|                                       |     |   TiDB Cloud / MySQL 8 (15 tables):   |
|                                       |     |   - users & user_profiles tables      |
|                                       |     |   - products, criteria, steps, media  |
|                                       |     |   - enrollments & product_feedback    |
|                                       |     |   - problems, comments & solutions    |
+---------------------------------------+     +---------------------------------------+
```

---

## 3. Domain Data Model & Schemas

### Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USER ||--|| PROFILE : "defines"
    USER ||--o{ PRODUCT : "creates (as Builder)"
    USER ||--o{ ENROLLMENT : "enters (as Tester, keyed email:productId)"
    USER ||--o{ FEEDBACK : "submits"
    USER ||--o{ PROBLEM : "posts"
    USER ||--o{ PROBLEM_VALIDATION : "validates"

    PRODUCT ||--o{ ENROLLMENT : "receives"
    PRODUCT ||--o{ FEEDBACK : "collects"
    PRODUCT ||--o{ PRODUCT_VIEW : "tracks"
    PRODUCT }o--o{ PROBLEM : "solves (linked via attachedSolutionIds)"

    FEEDBACK ||--o| BUILDER_REPLY : "contains single editable reply"
```

---

### Detailed Entity Schemas

#### 1. User & Profile Entity (`UserProfile`)
Stored under localStorage key: `buildboard_demo_profiles` (keyed by `normalizedEmail`).
```typescript
interface UserProfile {
  email: string;                  // Primary key (normalized lowercase)
  name: string;                   // User display name
  role: 'builder' | 'tester' | 'both';
  bio?: string;
  experienceLevel?: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  targetRoles: string[];          // e.g. ["Frontend Developer", "Product Manager"]
  targetIndustries: string[];     // e.g. ["Developer Tools", "Fintech", "AI/ML"]
  targetTechnologies: string[];   // e.g. ["React", "Python", "Tailwind", "Docker"]
  interests: string[];            // General category tags
  createdAt: string;              // ISO 8601 Timestamp
  updatedAt: string;
}
```

#### 2. Product Entity (`Product`)
Stored under localStorage key: `buildboard_demo_custom_products` and merged with `src/data/products.js`.
```typescript
interface Product {
  id: string;                     // Human-readable slug (e.g. "zenith-focus", with suffix on collision: "zenith-focus-4819")
  name: string;                   // Product name
  tagline: string;                // Short 1-sentence value proposition
  description: string;            // Extended markdown product description
  creatorEmail: string;           // Foreign key -> UserProfile.email
  creatorName?: string;           // Cached display name
  categories: string[];           // Primary categories (e.g. ["DevTools", "Productivity"])
  audience: string;               // Target user description text
  targetRoles: string[];          // Ideal tester roles
  targetIndustries: string[];     // Applicable industries
  targetTechnologies: string[];   // Required or used tech stacks
  targetExperience?: string;      // Optional experience requirement
  feedbackRequest: string;        // Explicit question the builder wants answered
  whatToTry: string[];            // Ordered steps/tasks for tester to execute
  productUrl: string;             // External prototype URL (GATED behind enrollment)
  githubUrl?: string;             // Optional source repository URL
  enrollmentPaused: boolean;      // Gate control (true = blocks new testers)
  createdAt: string;              // ISO 8601 Timestamp
  updatedAt: string;              // Note: Pausing must NOT alter updatedAt
  gallery?: string[];             // URLs / IndexedDB keys of product preview screenshots
}
```

#### 3. Enrollment Entity (`EnrollmentDictionary`)
Stored under localStorage key: `buildboard_demo_enrollments` as a key-value dictionary.
```typescript
// Key format: `${testerEmail.toLowerCase()}:${productId}`
// Value: ISO 8601 enrollment timestamp string
type EnrollmentDictionary = Record<string, string>;

// Example:
// {
//   "tester@buildboard.dev:zenith-focus": "2026-10-18T10:00:00.000Z"
// }
```

#### 4. Feedback Entity (`Feedback`)
Stored under localStorage key: `buildboard_demo_feedback`.
```typescript
interface Feedback {
  id: string;                     // e.g. "fb_1729123456789"
  productId: string;              // Foreign key -> Product.id
  userEmail: string;              // Foreign key -> UserProfile.email
  userName: string;               // Display name at time of submission
  category: 'What worked well' | 'Bug or issue' | 'Usability' | 'UI' | 'Feature idea' | 'Other';
  workflow: string;               // Context: "What were you trying to do?"
  outcome: string;                // Critique: "What happened vs expected?"
  experience?: string;            // Qualitative rating / overall experience
  likes?: number | string[];      // Helpful upvote count or voters
  isHelpful: boolean;             // Builder toggle (drives Recognition score)
  createdAt: string;              // ISO 8601 Timestamp
  reply?: BuilderReply;           // Single editable builder reply
}

interface BuilderReply {
  text: string;                   // Reply body text
  repliedBy: string;              // Builder email
  repliedAt: string;              // ISO 8601 creation timestamp
  updatedAt?: string;             // ISO 8601 edit timestamp
}
```

#### 5. Problem Validation Entity (`Problem`)
Stored under localStorage key: `buildboard_demo_problems` and merged with `src/data/problems.js`. Fully shipped with Reddit-style nested discussion comments.
```typescript
interface Problem {
  id: string;                     // e.g. "prob-1" or slug
  title: string;
  statement?: string;             // Core problem statement
  description: string;
  category: string;
  workarounds?: string;           // How users currently cope
  targetRoles: string[];
  targetIndustries: string[];
  authorEmail: string;
  authorName: string;
  validatedBy: string[];          // Array of voter emails who validated the problem
  testerSignups?: string[];       // Testers volunteering to test solutions
  attachedSolutionIds: string[];  // Array of Product.id solving this problem
  comments?: ProblemComment[];    // Nested comment hierarchy
  createdAt: string;
}

interface ProblemComment {
  id: string;
  authorName: string;
  authorEmail: string;
  text: string;
  createdAt: string;
  helpfulCount?: number;
  replies?: ProblemComment[];     // Nested replies with collapsible toggle
}
```

---

## 4. Component Hierarchy & UI Topology

BuildBoard renders `<Navbar />` and `<Footer />` inside each individual page component for modular styling and per-view control, rather than once globally in `App.jsx`.

```
<BrowserRouter>
 └─► <ThemeProvider>
       └─► <AuthProvider>
             └─► <DemoDataProvider>
                   └─► <App>
                        │
                        ├── <SkipToContent />             # Screen-reader skip navigation
                        ├── <OpeningIntro />              # 400ms entrance animation check
                        │
                        └── <Suspense fallback={<PageFallback />}>
                             └── <Routes>
                                  ├── <LandingPage>
                                  │    ├── <Navbar />
                                  │    ├── HeroSection & ProductSpotlight (inline spotlight)
                                  │    ├── <InteractiveBentoShowcase />
                                  │    ├── HowItWorksSection
                                  │    └── <Footer />
                                  │
                                  ├── <ExplorePage>
                                  │    ├── <Navbar />
                                  │    ├── SearchBar & CategoryFilters
                                  │    ├── RecommendationsRail
                                  │    ├── ProductGrid
                                  │    └── <Footer />
                                  │
                                  ├── <ProductDetailsPage>
                                  │    ├── <Navbar />
                                  │    ├── FeedbackReminderBanner (getFeedbackReminderInfo)
                                  │    ├── ProductHero, Gallery & Tagline
                                  │    ├── EnrollmentGate (Unlocks URL & Test Checklist)
                                  │    ├── WhatToTryList
                                  │    ├── FeedbackSubmissionForm (6 categories + experience)
                                  │    ├── FeedbackThreadFeed (Single editable reply per note)
                                  │    └── <Footer />
                                  │
                                  ├── <SubmitProductPage> (Multi-step listing builder with /api/media upload)
                                  ├── <BuilderDashboardPage> (Metrics: Views, Enrolled, Feedback)
                                  ├── <TesterActivityPage> (Active enrollments, Recognition)
                                  ├── <ProfileSetupPage> (Role, Industry, Tech tag selectors)
                                  ├── <ProblemsPage> / <SubmitProblemPage> / <ProblemDetailsPage>
                                  ├── <VerifyEmailPage> (Simulated email verification)
                                  ├── <SignInPage> / <SignUpPage> / <NotFoundPage>
                                  └── <AboutPage>
```

> [!NOTE]
> **Component Library Status**: There are 12 component files in `src/components/`. `ProductCard.jsx`, `ShowcaseCarousel.jsx`, and `ThemeToggle.jsx` are standalone modular building blocks in `src/components/` that are currently unimported in the active routes (the landing page uses an inline `ProductSpotlight` rather than `ShowcaseCarousel`, and individual pages manage themes and cards directly).

---

## 5. Recommendation & Matching Algorithm Specification

Implemented in `src/utils/recommendations.js` via `getRecommendedProducts(products, profile, limit = 4)`.

### Mathematical Scoring Function
Every matching criterion adds exactly **+1 point** to the total match score. The total score is equal to the total count of matched reasons:

$$\text{Score}(P, U) = |P_{\text{categories}} \cap U_{\text{interests}}| + |P_{\text{roles}} \cap U_{\text{roles}}| + |P_{\text{tech}} \cap U_{\text{tech}}| + |P_{\text{industries}} \cap U_{\text{industries}}| + E(P, U)$$

Where experience match $E(P, U)$:
$$E(P, U) = \begin{cases} 
1 & \text{if } P_{\text{targetExperience}} \neq \text{null and } P_{\text{targetExperience}} = U_{\text{experienceLevel}} \\
0 & \text{otherwise}
\end{cases}$$

### Match Reasons & Ranking
- **Score Calculation**: $\text{Score} = \text{reasons.length}$.
- **Transparent Explanations**: Each matching attribute generates a human-readable explanation string (e.g. `"Matches your role: Frontend Developer"`, `"Uses React"`, `"Matches your interest in DevTools"`).
- **Ranking**: Products are sorted in descending order of `matchScore`. Only products with $\text{Score} > 0$ are included in recommendations.
- **No Category Labels**: Unlike earlier draft proposals, the code does not classify products into "High / Moderate / Low" match badges. Products display the exact match count and reason bullet list directly.

---

## 6. Security Architecture & Threat Model

### Production Security Posture
1. **Production Authentication Implemented**: Authentication is handled by Firebase Authentication. User credentials, salted password hashes, and email verification tokens never hit our application server. The frontend client exchanges Firebase ID tokens with the Express API over `Authorization: Bearer <token>`.
2. **Server-Side Token Verification (`requireAuth.js`)**: The backend utilizes `firebase-admin/auth` with `verifyIdToken(token, true)` to verify cryptographic signature, expiration, and revocation status. Accounts with unverified emails (`email_verified = false`) are rejected with `403 Forbidden`.
3. **HTTP, CORS & Rate-Limit Hardening (`server.js`)**:
   - Configures `helmet()` with `crossOriginResourcePolicy: { policy: 'cross-origin' }` for `/api/media/:id` rendering.
   - Enforces strict production CORS origin validation (mandatory HTTPS, rejects wildcard `*`, localhost, and non-443 ports in production).
   - Protects endpoints with tiered `express-rate-limit` policies: `standardLimiter` (300 req / 15 min), `authLimiter` (40 req / 15 min), `viewLimiter` (120 req / 15 min), and `mutationLimiter` (300 writes / 15 min; explicitly skips `GET`, `HEAD`, and `OPTIONS` preflights).
   - Caps JSON request payloads at `32kb` globally and raw binary uploads on `/api/media` at `10mb`.
4. **Server-Enforced Enrollment Gate & Atomic Quotas**: `product_url` is strictly masked in catalog endpoints and unmasked only for verified creators or enrolled testers. Enrollment requests execute inside `START TRANSACTION` with `FOR UPDATE` row-level locks on `products` and `product_enrollments`.

### Production Security Model (Target Architecture)
```
                                CLIENT UNTRUSTED BOUNDARY
─────────────────────────────────────────────────────────────────────────────────────────
                                SERVER TRUSTED BOUNDARY

[Client Browser] 
       │
       ├─► 1. Firebase Authentication (Client SDK: Email/Password, Email Verification)
       │     └─► Obtains cryptographically signed Firebase ID token (JWT)
       │
       ├─► 2. Express 5 API Server (:3001)
       │     ├─► Helmet HTTP protection & CORS origin whitelist
       │     ├─► requireAuth middleware: firebaseAuth.verifyIdToken(token, checkRevoked)
       │     ├─► Extracts verified claims: uid, email, email_verified
       │     └─► Server-Enforced Enrollment Gate (Upcoming):
       │           'productUrl' is ONLY included in JSON payload if:
       │           EXISTS(SELECT 1 FROM enrollments WHERE user_id = req.user.id)
       │
       └─► 3. MySQL 8 Database (buildboard)
             ├─► users table: keyed by stable firebase_uid
             └─► Foreign key relations (products, feedback, enrollments) with ON DELETE CASCADE
```

---

## 7. Production Relational Schema & REST API Reference

> **Implementation Status**: All **15 relational tables** (`backend/schema.sql`, migrations `001_users.sql` through `010_media_files.sql`) and **all production API route modules** are **Shipped**. Full table-by-table column definitions and SQL use cases are documented in [`docs/BuildBoard_Database_Documentation.docx`](./BuildBoard_Database_Documentation.docx) and [`backend/schema.sql`](../backend/schema.sql).

### REST API Endpoint Specification (Implemented)

| Method | Endpoint | Access | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health`, `/api/health/live`, `/api/health/ready` | Public | Liveness & TiDB/MySQL readiness checks (`SELECT 1`) | **Shipped** |
| `POST` | `/api/auth/me` | Bearer (Verified Email) | Idempotent user identity upsert by Firebase UID | **Shipped** |
| `GET` / `PUT` | `/api/profiles/me` | Bearer (Verified Email) | Retrieves or validates & updates user profile JSON | **Shipped** |
| `GET` | `/api/profiles/check-username`, `/api/profiles/u/:username` | Auth / Public | Real-time username availability & public profile view | **Shipped** |
| `GET` | `/api/products` | Public / Optional Auth | Returns product catalog (masks `product_url`) | **Shipped** |
| `GET` | `/api/products/:slugOrId` | Public / Optional Auth | Returns detail view (unmasks `product_url` only if owner/enrolled) | **Shipped** |
| `POST` / `PATCH` / `DELETE` | `/api/products` & `/api/products/:slugOrId` | Bearer (Owner) | Creates, updates/toggles pause, or atomically deletes product | **Shipped** |
| `POST` | `/api/products/:slugOrId/view` | Public (Rate-limited) | Increments listing `views_count` | **Shipped** |
| `POST` / `DELETE` | `/api/products/:slugOrId/enroll` | Bearer (Tester) | Atomic `FOR UPDATE` quota-checked enrollment & unenrollment | **Shipped** |
| `GET` | `/api/enrollments/me` | Bearer (Tester) | Lists active prototype enrollments for current user | **Shipped** |
| `GET` / `POST` | `/api/products/:slugOrId/feedback` | Public / Enrolled | Lists critiques or submits structured feedback | **Shipped** |
| `GET` | `/api/feedback/me` | Bearer (Tester) | Retrieves feedback history & helpfulness recognition score | **Shipped** |
| `POST` / `PATCH` | `/api/feedback/:id/reply`, `/api/feedback/:id/helpful` | Bearer (Owner) | Saves builder reply JSON or toggles helpful badge | **Shipped** |
| `GET` / `POST` | `/api/problems`, `/api/problems/:slugOrId/*` | Public / Auth | Problem Hub CRUD, validations, signups, comments, solutions | **Shipped** |
| `GET` / `PATCH` | `/api/notifications`, `/api/notifications/:id/read` | Bearer | Fetches user inbox alerts & marks read status | **Shipped** |
| `POST` / `GET` | `/api/media`, `/api/media/:id` | Bearer / Public | Stores & serves `MEDIUMBLOB` screenshots with 1-yr cache | **Shipped** |

---

## 8. Performance & Scalability Characteristics

1. **Client Bundle Optimization**:
   - Dynamic route splitting (`React.lazy`) divides the application into lightweight page chunks loaded on-demand.
   - Initial load payload is restricted to core layout components (`Navbar`, `Footer`, `AuthContext`), maintaining fast Largest Contentful Paint (LCP) times.
2. **Deterministic Recommendation Speed**:
   - `computeProductMatch` operates in $O(N \cdot M)$ time where $N$ is product count and $M$ is tag count ($<15$ tags).
   - Entire catalog recommendation sorting runs in $< 2\text{ms}$ on standard hardware.
3. **Database Performance Target (Post-Migration)**:
   - Composite index on `(criteria_type, criteria_value)` allows fast tag-intersection queries using relational `JOIN` operations.
   - Product view tracking can be buffered in a Redis counter (`INCR product:views:<id>`) and flushed to MySQL periodically via background job to avoid database write contention.
