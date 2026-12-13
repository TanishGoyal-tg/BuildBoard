# BuildBoard — Project Summary & Evolution Overview (`summary.md`)

This document provides a complete, high-level summary of **BuildBoard**: what the project is, what features were built, all architectural and design changes made, and the strategic rationale behind every decision.

---

## Table of Contents
1. [What is BuildBoard?](#1-what-is-buildboard)
2. [The Core Problem & Solution](#2-the-core-problem--solution)
3. [Full Feature Inventory (What We Implemented)](#3-full-feature-inventory-what-we-implemented)
4. [Evolution Analysis: What Changed from the Old Project & Why](#4-evolution-analysis-what-changed-from-the-old-project--why)
5. [Technical Architecture & Tooling](#5-technical-architecture--tooling)
6. [Design System, Aesthetics & Accessibility](#6-design-system-aesthetics--accessibility)
7. [Current State & Next Milestones](#7-current-state--next-milestones)

---

## 1. What is BuildBoard?

**BuildBoard** is a collaborative web platform where early-stage software builders connect with relevant beta testers to test working prototypes, gather structured critiques, and iterate on their products before public launch.

It transforms the chaotic, superficial process of getting early feedback into a dependable, structured, and mutually beneficial exchange.

---

## 2. The Core Problem & Solution

### The Problem
- **The Upvote Trap**: Broad launch platforms (e.g. Product Hunt, Reddit, Hacker News) prioritize visibility, marketing polish, and popularity contests. 
- **Low Signal Feedback**: Builders with early prototypes get superficial comments (*"Cool project! Upvoted!"*) rather than actionable reports on bugs, confusing UX, or missing capabilities.
- **Audience Mismatch**: Builders struggle to find testers who actually possess the relevant technical or domain context (e.g., a Kubernetes devtool tested by someone who has never touched Docker).
- **Lack of Tester Incentive**: Testers who spend 30 minutes testing an unpolished app rarely receive recognition or follow-ups from the maker.

### The BuildBoard Solution
1. **Targeted Audience Specification**: Builders define exactly who their prototype is for (roles, industries, technologies, experience).
2. **Explainable Matching**: Testers discover software aligned with their skills via transparent, score-backed recommendations (`getRecommendedProducts`), where each matching criterion adds +1 to the match score.
3. **Enrollment Gate**: Prototype URLs and testing guidelines are protected until testers actively commit to testing.
4. **Structured Critiques**: Testers submit structured feedback categorized by type (*What worked well*, *Bug or issue*, *Usability*, *UI*, *Feature idea*, *Other*), detailing their experience and specific highlights.
5. **Maker Reply & Recognition Loop**: Builders post an editable reply directly to critiques and toggle a "Helpful" mark, granting the tester public **Recognition Points**.

---

## 3. Full Feature Inventory (What We Implemented)

### 1. Interactive Landing Page (`LandingPage.jsx`)
- **Kinetic Typography**: Word-by-word animated hero headline (*"Working prototypes. Real feedback."*) with terracotta gradients.
- **3D Interactive Hero Preview**: Floating browser mockup card with real-time mouse-tracking 3D tilt physics and specular highlights.
- **Interactive 4-Card Bento Grid (`InteractiveBentoShowcase.jsx`)**:
  - Live browser preview switching between multiple app prototypes.
  - Interactive criteria tag matcher with real-time profile compatibility calculation.
  - Interactive critique composer with category and severity selectors.
  - Recognition points dynamic counter with badge unlocks.
- **Product Spotlight Carousel**: Clean, responsive spotlight component embedded directly inside `LandingPage.jsx`. (Note: `ShowcaseCarousel.jsx` is maintained in `src/components/` as a continuous fast-paced marquee component).
- **How It Works Timeline**: 3-step connected visual path demonstrating the builder-to-tester lifecycle.

### 2. Catalog & Discovery (`ExplorePage.jsx`)
- **Search & Multi-Axis Filtering**: Instant client-side filtering across keywords, categories, roles, and tech stacks.
- **Explainable Recommendations Engine (`recommendations.js`)**: `getRecommendedProducts` matches tester profile tags against product criteria (+1 point per matched category, role, industry, technology, or explicit experience), presenting transparent reasons sorted by match count.

### 3. Product Details & Enrollment Gate (`ProductDetailsPage.jsx`)
- **Gated Access**: Masks the external prototype link (`productUrl`) and test checklist until the user clicks "Enroll".
- **"What to Try" Task Checklist**: Clear, step-by-step instructions guiding testers through high-priority user journeys.
- **View Counter**: Increments product views on mount via `recordProductView` and surfaces view counts to builders.
- **Feedback Feed**: Chronological list of community critiques with builder responses.

### 4. Structured Feedback System
- **Categorized Inputs**: Submissions classified as *What worked well*, *Bug or issue*, *Usability*, *UI*, *Feature idea*, or *Other*.
- **High-Signal Context**: Prompts testers for *What were you trying to do & what happened?* (`experience`) and *What worked well or what did you like?* (`likes`).
- **Builder Reply**: Product owners can write and edit a dedicated reply on each critique (3–1,000 characters) via `replyToFeedback`.

### 5. Recognition & Reputation System
- **Derived Recognition Points**: Testers receive 1 point whenever a builder marks their feedback as "Helpful" (`toggleFeedbackHelpful`).
- **Dynamic Calculation**: Points are derived from actual feedback records, eliminating database sync drift or counter tampering.

### 6. Builder Analytics Dashboard (`BuilderDashboardPage.jsx`)
- **Multi-Product Analytics**: Aggregates total page views, active enrollments, and feedback submissions.
- **Conversion Funnel Tracking**: Calculates enrollment-to-feedback conversion rates for each listing.
- **Listing Controls**: Instant controls to pause/resume enrollments without resetting listing modification dates.

### 7. Tester Activity Hub (`TesterActivityPage.jsx`)
- **Enrollment Management**: Direct access to all prototypes the tester is currently enrolled in (stored as `"email:productId"` mappings with enrollment timestamps).
- **Time-Tiered Feedback Reminders (`feedbackReminder.js`)**: `getFeedbackReminderInfo` generates contextual reminder banners on the product details page across three elapsed-time tiers: `recent` (<24h), `early` (24–72h), and `followup` (72h+).
- **Dismissal Persistence**: Single-click dismissal stored in localStorage (`buildboard_demo_reminder_dismissals`).
- **Feedback History**: Complete log of past submissions and builder endorsements.

### 8. Community Problems Hub (`ProblemsPage.jsx`, `ProblemDetailsPage.jsx`)
- **Pain Point Validation**: Founders and users post unsolved user problems to validate demand before writing code.
- **Validation Upvotes**: Community members validate problems with a single click (`toggleProblemValidation`).
- **Solution Attachment Hub**: Builders can link their prototypes directly to the problems they solve (`attachProblemSolution`).
- **Reddit-Style Nested Comments**: Multi-level hierarchical comment threads with interactive expand/collapse arrow buttons, clickable thread guidelines, and contextual reply forms.

### 9. User Profile & Targeting (`ProfileSetupPage.jsx`)
- Customization for roles (e.g. *Full Stack Developer*, *Product Designer*), industries (*DevTools*, *SaaS*, *Fintech*), and technical proficiencies (*React*, *Node.js*, *Python*).
- Feeds directly into the deterministic recommendation engine.

---

## 4. Evolution Analysis: What Changed from the Old Project & Why

The previous iteration (`BuildBoard-Landing-Full`) was a single-page marketing concept with no real functionality. The table below details what changed and the rationale behind each transformation:

```
+------------------------------------------------------------------------------------------------------------------+
| AREA                 | BEFORE (BuildBoard-Landing-Full)    | AFTER (Current BuildBoard)        | WHY WE DID IT                    |
+------------------------------------------------------------------------------------------------------------------+
| Architecture         | Monolithic single-file tab switcher | Multi-route React Router 8 SPA    | Enable deep linking, browser     |
|                      | (App.jsx was 358 lines)             | (^8.4.0) with lazy-loaded chunks  | history, and page lifecycles     |
|                      |                                     |                                   |                                  |
| Core Purpose         | Upvote leaderboard & rankings       | Structured peer testing loop with | Upvotes create vanity contests;  |
|                      |                                     | enrollment gate and critiques     | builders need actionable bugs    |
|                      |                                     |                                   |                                  |
| Data Persistence     | Volatile in-memory mock objects;    | 9 LocalStorage namespaces +       | Enable multi-session testing and |
|                      | all state reset on refresh          | IndexedDB client media storage    | media uploads without a backend  |
|                      |                                     |                                   |                                  |
| Data Domain          | Reused existing real apps           | Original prototypes using slug    | Avoid confusion with real tools; |
|                      | (JSON Crack, Excalidraw, etc.)      | IDs (suffix on collision)         | model authentic prototype needs  |
|                      |                                     |                                   |                                  |
| Prototype Access     | Links immediately public to anyone  | Enrollment Gate pattern (keyed by | Incentivize tester commitment    |
|                      |                                     | "email:productId" in storage)     | and track conversion metrics     |
|                      |                                     |                                   |                                  |
| Recommendations      | None; static list                   | Deterministic scoring engine with | Build user trust with explainable|
|                      |                                     | reasons count (+1 per match)      | matching; zero API overhead      |
|                      |                                     |                                   |                                  |
| User Feedback        | None; only read-only testimonials   | 6 structured feedback categories  | Standardize bug and UX critique  |
|                      |                                     | with single editable maker reply  | collection for makers            |
|                      |                                     |                                   |                                  |
| Gamification         | Upvote counters                     | Derived Recognition points        | Reward high-signal critique      |
|                      |                                     | based on "Helpful" marks          | rather than voting popularity    |
|                      |                                     |                                   |                                  |
| Tester Engagement    | None                                | Time-tiered feedback reminder     | Prevent enrollment abandonment    |
|                      |                                     | banner (recent, early, followup)  | and improve completion rates     |
|                      |                                     |                                   |                                  |
| Pre-Build Validation | None                                | Shipped Community Problems hub    | Validate user pain points        |
|                      |                                     | with solution linking & nesting   | before building software         |
|                      |                                     |                                   |                                  |
| Component Layout     | Global monolithic shell             | Navbar & Footer rendered inside   | Allows customized page padding,   |
|                      |                                     | each individual page component    | sticky layouts, and modals        |
|                      |                                     |                                   |                                  |
| Styling & Theme      | 13 separate vanilla CSS files       | Tailwind CSS v4 engine with       | High-speed compilation, unified  |
|                      | with inconsistent variables         | CSS-native @theme tokens          | light/dark mode design system     |
|                      |                                     |                                   |                                  |
| Visual Polish        | Cluttered card borders, pill spam,  | Clean negative space, typography, | Reduce visual fatigue; focus on  |
|                      | and redundant kicker subheaders     | and purposeful Motion physics     | content readability and delight  |
+------------------------------------------------------------------------------------------------------------------+
```

---

## 5. Technical Architecture & Tooling

| Layer | Technology | Key Capabilities |
| :--- | :--- | :--- |
| **Framework** | React 19 (JSX) | Modern hooks, functional components, concurrent rendering |
| **Build Tool** | Vite 8 | Near-instant HMR (<50ms), optimized production bundles |
| **Routing** | React Router 8 (`react-router ^8.4.0`) | Declarative routing, `useNavigate`, `useParams`, `useLocation` |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | CSS-first `@theme` declarations, custom color variables |
| **Motion** | `motion/react` | 3D spring tilt, layout animations, exit transitions, gestures |
| **State Management** | Redux Toolkit (`@reduxjs/toolkit ^2.13.0`, `react-redux ^9.3.1`) | Sliced state domains (`products`, `problems`, `feedback`, `enrollments`, `notifications`, `profiles`, `ui`), memoized `createSelector` hooks, `createAsyncThunk` API actions, and `DemoDataContext` compatibility facade |
| **Provider Hierarchy** | Nested Provider Chain | `Provider (Redux) > BrowserRouter > ThemeProvider > AuthProvider > DemoDataProvider` |
| **Media & Client Storage** | Native TiDB Media + Browser Preferences | Binary screenshots (`<=10 MB`) persisted in TiDB `media_files` (`MEDIUMBLOB`) via `/api/media`; browser stores theme & lightweight UI preferences |
| **Client Authentication** | Firebase Web SDK (`firebase ^13.1.0`) | 1-Click Google OAuth (`signInWithPopup`), Email/Password with mandatory verification, and persistent sessions |
| **Backend API** | Node.js (>=22) + Express 5 | REST API (`:3001` / Render) with Helmet security headers, strict HTTPS/CORS origin whitelisting, and read/mutation rate limiters |
| **Server Authentication** | Firebase Admin (`firebase-admin ^13.5.0`) | Cryptographic verification of Firebase ID tokens, claims validation, and revocation checks |
| **Database** | TiDB Cloud / MySQL 8 (`mysql2/promise`) | 15 normalized relational tables across 10 tracked migrations with ACID transactions and row-level locking |
| **Components** | Modular UI component suite | Reusable components across `frontend/src/components/` (`Navbar`, `Footer`, `ProductCard`, etc.) |
| **Automated Tests** | Unit, Integration & Lint Suites | Node `--test` security/validation/migration test suites + ESLint 10 + `vite build` verification |

---

## 6. Design System, Aesthetics & Accessibility

- **Color Palette**:
  - Warm Terracotta Primary (`#c85a32` / `#d96b43` / `#e07a5f`): Conveys creativity, craftsmanship, and warmth without generic SaaS blues.
  - Neutral Light Backgrounds (`#fdfbf7`, `#f7f4ee`): Soft cream surfaces reduce eye strain.
  - Slate Dark Mode (`#121316`, `#1a1b20`): High-contrast, sleek surfaces with subtle border glows.
- **Typography**: Clean modern sans-serif with tight letter tracking, bold headline hierarchy, and readable body line-heights.
- **Accessibility & Motion Safety**:
  - `SkipToContent.jsx` enables keyboard-first screen reader bypass.
  - Complete `prefers-reduced-motion` compliance across all Motion spring animations and carousels.
  - Minimum 44px touch targets on mobile viewports.

---

## 7. Current State & Completed Milestones

### Current State
BuildBoard operates as a **full-stack cloud application** deployed on **Vercel** (Frontend), **Render** (Express 5 API), and **TiDB Cloud** (MySQL 8-compatible serverless database):
- **Authentication & User Identity**: Account credentials, Google OAuth, and email verification are managed via **Firebase Authentication**. The **Express 5 API** verifies Firebase ID tokens via Firebase Admin SDK and maps `firebase_uid` to internal `users.id` records.
- **User Profile Persistence (Milestone 1 — Shipped)**: `user_profiles` stores normalized JSON attributes including enforced unique handles (`/api/profiles/check-username`, `/api/profiles/me`, `/api/profiles/u/:username`).
- **Product Listings Persistence (Milestone 2 — Shipped)**: Normalized `products`, `product_target_criteria`, and `product_test_steps` tables drive `/api/products`, supporting full CRUD, pause/resume controls, atomic deletion of child records, and `views_count` tracking (`008_views_count.sql`).
- **Enrollments & Gated Prototype Access (Milestone 3 — Shipped)**: `product_enrollments` (`UNIQUE(user_id, product_id)`) enforces owner exclusion, pause state, and `enrollment_limit` quotas (`009_enrollment_limit.sql`) inside `START TRANSACTION` with `FOR UPDATE` row-level locks.
- **Structured Feedback & Maker Replies (Milestone 4 — Shipped)**: `product_feedback` (`005_feedback.sql`, with `helpful_marked_at DATETIME DEFAULT NULL`) powers categorized critiques, maker JSON replies (`/api/feedback/:id/reply`), and helpfulness recognition points (`/api/feedback/:id/helpful`).
- **Pre-Code Problem Hub & Notifications (Milestone 5 — Shipped)**: Normalized `problems`, `problem_target_criteria`, `problem_validations`, `problem_tester_signups`, `problem_comments` (nested self-referencing hierarchy), `problem_solutions` (`006_problems.sql`), and `notifications` (`007_notifications.sql`) run natively in TiDB/MySQL.
- **Native Database Media Storage & Security Hardening (Milestone 6 — Shipped)**:
  - Replaced browser IndexedDB & Firebase Cloud Storage billing dependencies with native relational `MEDIUMBLOB` binary storage (`010_media_files.sql`, `/api/media`).
  - Removed sample mock seed products on startup via `purgeSampleData.js`, hardened production HTTPS/CORS origin validation, and configured separate read vs. mutation `express-rate-limit` tiers (skipping `GET`/`HEAD`/`OPTIONS` preflights on mutation endpoints).

### Next Focus Areas
1. **End-to-End Automated CI Coverage**: Expand integration test coverage against ephemeral MySQL/TiDB containers for `/api/media`, `/api/problems`, and concurrent enrollment locks.
2. **Developer Tooling Integrations**: Optional GitHub release/PR webhook sync for iterative prototype changelogs.
3. **Community Discovery**: Enhanced match-score surfacing across public builder and tester profiles (`/u/:username`).
