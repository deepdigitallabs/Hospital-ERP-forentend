# Technical Architecture & Implementation Documentation
### Executive Summary for Chief Technology Officer

**Platform:** Sanjeevani — Clinical OS & AI  
**Repositories:** `Hospital-ERP-forentend` (Vite + React SPA) · `Hospital-ERP-Backend` (Node.js + Express REST API)  
**Document Version:** 3.7 (Appendix B — End-to-End Flows F-01–F-38, Sequence Diagrams & Error Codes)  
**Last Updated:** 21 December 2026  
**Deployment Scope:** **Internal product for our own clinics** (one deployment per clinic; multi-tenant SaaS is an optional future track — see `Section 2.3`)  
**Classification:** Internal — Engineering & Executive Leadership  

---

## Executive Snapshot: Top 6 Risks & CTO Asks

| # | Top Risk | Score | Impact if Unresolved | Immediate Ask / Decision Needed |
| --- | --- | :---: | --- | --- |
| **1** | **RBAC Bypass (`rbac.js` calls `next()`)** | **25/25** | Any caller can read/mutate clinical & admin routes | **Approve Phase 0 freeze** on real patient onboarding until deny-by-default RBAC + CI route test land |
| **2** | **Non-Expiring JWTs & Third-Party Cookie Setup** | **20/25** | Stolen token valid indefinitely; cross-domain cookies fail in Safari/Brave | **Approve single registrable domain** (`app.` + `api.` or Vercel `/api` rewrite proxy) + `15–30m` TTL + CSRF header |
| **3** | **Plaintext Encryption Fallback & Unpeppered Phone Hashes** | **20/25** | Missing key silently stores plaintext PII; 10-digit SHA-256 brute-forced in seconds | **Approve key rotation sprint** (`AES-256-GCM` fail-fast + `HMAC-SHA256` external pepper) |
| **4** | **Self-Hosted MedGemma 2 GPU Budget & CDSCO Scope** | **16/25** | Unbudgeted GPU spend (`$350–$1,400+/mo`) or unintended SaMD regulatory exposure | **Decide AI hosting tier** (dedicated GPU vs. quantized small-GPU/on-prem) + engage regulatory counsel before AI launch |
| **5** | **Dual-Store Drift & In-Process Cron/Queue** | **16/25** | Split-brain data across Mongo/Postgres; duplicate 8 AM WhatsApp reminders when scaled | **Sign off on Postgres day-one rule** for all new tables + Phase 2 cut-over (no cross-DB transactions) |
| **6** | **HRM Deferral & Internal Scope Decision** | **12/25** | Building HRM early delays Phase 0 security & first production clinic go-live | **Confirm HRM Sprint 1 starts after Phase 0 + first production go-live** (external payroll CSV export; no PAN/bank/Aadhaar stored) |

---

## Revision History

| Version | Date | Author | Approver | Summary of Changes |
| --- | --- | --- | --- | --- |
| **v1.0** | 20 Dec 2026 | Engineering | Pending CTO | Initial CTO technical architecture grounded in both repositories |
| **v1.1** | 20 Dec 2026 | Engineering | Pending CTO | Expanded to full point-by-point format with Mermaid diagrams |
| **v2.0** | 20 Dec 2026 | Engineering | Pending CTO | Added pre-PHI blockers, Risk Register, DPDP Act 2023, phased roadmap, ADRs, env vars, glossary |
| **v3.0** | 20 Dec 2026 | Engineering | Pending CTO | Integrated **self-hosted MedGemma 2** + VPC-isolated n8n; fixed CSRF/cookie domain, Node 22 LTS, Postgres day-one table rule, unified status legend, updated ER diagram; added DPDP minor consent, RBAC matrix, auth/break-glass policy, pipeline security (`gitleaks`, `Trivy`, rollback), downtime/DSR/incident runbooks, audit immutability, Rx validity checklist, bundle budgets, and risk scores |
| **v3.1** | 20 Dec 2026 | Engineering | Pending CTO | Removed **n8n** completely in favor of native Node.js automation (`cronJobs.js` → `WhatsAppMessageQueue` → `watiService.js`); refactored hardcoded `n8n` webhook POST out of `cronJobs.js` and updated Dashboard messaging label |
| **v3.2** | 20 Dec 2026 | Engineering | Pending CTO | Added **Intended-Use Statement & CDSCO (21 July 2026) scoping** for MedGemma 2; added full **Regulatory Applicability Matrix** (DPDP Rules 2025, SPDI, CERT-In 6h/180d/NTP, NMC, Telemedicine, MoHFW EHR, TRAI DLT), **Certifications & Approvals Matrix** (ABDM, ISO 27001, VAPT, CDSCO MDR 2017), **Data Fiduciary vs. Processor** role definition, **90-day Grievance SLA**, unified **CERT-In + DPDP breach runbook**, and Phase 1 VAPT/ISO 27001 & Phase 3 ABDM sandbox milestones |
| **v3.3** | 20 Dec 2026 | Engineering | Pending CTO | Added **Tiered HRM Module** (`Section 4.1`), 7 PostgreSQL day-one HR tables in ER diagram, `/api/v1/hr/*` security zone, `hr_manager`/`payroll_admin`/`employee` RBAC roles, employee DPDP/Aadhaar/biometric rules, risk rows `R-13` & `R-14`, phased HRM roadmap, and **`ADR-007` (build vs. integrate payroll)** |
| **v3.4** | 21 Dec 2026 | Engineering | Pending CTO | Scoped HRM for **single-clinic (own clinics)** deployment and added **Appendix A** with the build-ready PostgreSQL/Prisma HRM MVP schema, `/api/v1/hr/*` endpoint spec, and `assertValidDoctorCredential()` guard |
| **v3.5** | 21 Dec 2026 | Engineering | Pending CTO | Refined Appendix A & ER diagram with `leave_types`, `leave_balances`, `holidays`, `shift_assignments`, `payout_rules`, encrypted credential numbers, `half_day`, immutable `locked_at` payout snapshots, finalized `/api/v1/hr/*` routes, 4-sprint build order, and leave-to-slot-blocking workflow; explicitly marked multi-clinic HR settings out of scope |
| **v3.6** | 21 Dec 2026 | Engineering | Pending CTO | Fixed **cross-DB leave/payout workflow** via Postgres `hr_outbox_events`; switched money to **`Decimal(12,2)`**, dropped `PERCENTAGE` mode in v1, added **`PayoutLineItem`** + rule non-overlap; derived credential status from `expires_on` + safe rollout flag; session-based attendance with `@db.Date` & **`Asia/Kolkata`**; leave row locking & cancellation rules; explicit Mongo logical-ref note; dropped unnecessary PAN/bank/Aadhaar fields; unified `EmploymentType`, additive roles + maker-checker, DPDP employee legitimate-use wording ⚠️, internal-product scope statement, aligned Mongo decommission timeline, fixed Section 5 numbering/TOC/header date/Glossary RBAC roles |
| **v3.7** | 21 Dec 2026 | Engineering | Pending CTO | Added **Appendix B** with end-to-end flows **`F-01`–`F-38`** (Core Platform, HRM, Operations), Mermaid sequence diagrams for **`F-05`**, **`F-10`**, **`F-27`**, and **`F-30`**, and canonical API Error-Code Table; aligned F-30 payout mode with `v3.6` (`PER_VISIT`/`FIXED`) |

---

## Status Legend

All tables and controls across this document use **strictly four canonical statuses** (with urgency tagged separately as `P0` / `P1` / `P2` where relevant):

- **`Implemented`** — Verified present and active in code.
- **`Partial`** — Present in code with known gaps, incomplete wiring, or pending legal/runtime verification.
- **`Planned`** — Approved target design; not yet implemented in code.
- **`N/A`** — Explicitly out of scope for the current release.

---

## TABLE OF CONTENTS

1. [Executive Summary](#1-executive-summary)
2. [System Architecture Overview](#2-system-architecture-overview)
   - [2.1 High-Level Architecture](#21-high-level-architecture)
   - [2.2 Layered Architecture Pattern](#22-layered-architecture-pattern)
   - [2.3 Multi-Tenant Architecture](#23-multi-tenant-architecture)
   - [2.4 PHI Data-Flow Diagram](#24-phi-data-flow-diagram)
3. [Domain Model & Data Architecture](#3-domain-model--data-architecture)
   - [3.1 Core Entity Relationships](#31-core-entity-relationships)
   - [3.2 Database Schema Design & Consolidation Decision](#32-database-schema-design--consolidation-decision)
   - [3.3 Inclusive Demographics, Consent Log & Prescription Validity](#33-inclusive-demographics-consent-log--prescription-validity)
4. [Core Functional Modules](#4-core-functional-modules)
   - [4.1 Tiered HRM Module & Clinic Operational Hooks](#41-tiered-hrm-module--clinic-operational-hooks)
5. [Secure API Architecture & Versioning](#5-secure-api-architecture--versioning)
6. [Technical Stack & Environment Inventory](#6-technical-stack--environment-inventory)
   - [6.1 Backend Technology Stack](#61-backend-technology-stack)
   - [6.2 Frontend Technology Stack](#62-frontend-technology-stack)
   - [6.3 Environment Variable Inventory (Names Only)](#63-environment-variable-inventory-names-only)
   - [6.4 DevOps & Infrastructure](#64-devops--infrastructure)
7. [Implementation Patterns & Self-Hosted MedGemma 2 Controls](#7-implementation-patterns--self-hosted-medgemma-2-controls)
   - [7.1–7.5 Core Engineering Patterns](#71-repository-pattern)
   - [7.6 Self-Hosted MedGemma 2 Clinical AI Architecture](#76-self-hosted-medgemma-2-clinical-ai-architecture)
8. [Performance, Scalability & Testing Strategy](#8-performance-scalability--testing-strategy)
9. [Security Considerations, RBAC Matrix & Risk Register](#9-security-considerations-rbac-matrix--risk-register)
   - [9.0 Scored Risk Register](#90-scored-risk-register)
   - [9.1 Data Security & Audit Immutability](#91-data-security--audit-immutability)
   - [9.2 Application Security](#92-application-security)
   - [9.3 Access Control, Authentication Policy & RBAC Matrix](#93-access-control-authentication-policy--rbac-matrix)
   - [9.4 Compliance (India-First: Regulatory Matrix, CDSCO & Certifications)](#94-compliance-india-first-regulatory-matrix-cdsco--certifications)
10. [Deployment Architecture, Roadmap & Operations](#10-deployment-architecture-roadmap--operations)
    - [10.1 Phased Delivery Roadmap & Cost Estimates](#101-phased-delivery-roadmap--cost-estimates)
    - [10.2 Deployment Environments](#102-deployment-environments)
    - [10.3 CI/CD & Supply-Chain Security Pipeline](#103-cicd--supply-chain-security-pipeline)
    - [10.4 Kubernetes Deployment (Phase 4 Target)](#104-kubernetes-deployment-phase-4-target)
    - [10.5 Backup & Disaster Recovery](#105-backup--disaster-recovery)
    - [10.6 Monitoring & Alerting](#106-monitoring--alerting)
    - [10.7 Operational Runbooks (Downtime, Incident, DSR)](#107-operational-runbooks-downtime-incident-dsr)
11. [Architecture Decision Records (ADRs)](#11-architecture-decision-records-adrs)
12. [Glossary](#12-glossary)
13. [Appendix A: Single-Clinic MVP HRM Specification](#appendix-a-single-clinic-mvp-hrm-specification)
14. [Appendix B: End-to-End Feature Flows (F-01–F-38), Sequence Diagrams & Error Codes](#appendix-b-end-to-end-feature-flows-f-01f-38-sequence-diagrams--error-codes)

---

## 1. Executive Summary

**Sanjeevani — Clinical OS & AI** is a modular clinic and outpatient hospital ERP unifying patient intake, clinician scheduling, live OPD token queues, electronic medical records (MRD / E-prescribing), automated WhatsApp/cloud messaging, analytics, and **self-hosted clinical AI drafting (MedGemma 2)**.

The platform runs a **React 19 + Vite** single-page frontend (`Hospital-ERP-forentend`) communicating over REST with a **Node.js (22/24 LTS) + Express 5** modular API (`Hospital-ERP-Backend`). It currently spans **MongoDB (Mongoose 9)** and **PostgreSQL (Prisma 6)**; **PostgreSQL is the designated System of Record**, and **all new tables (`consent_logs`, `token_counters`, `ai_audit_logs`, `attachment_metadata`) are created in PostgreSQL from day one**.

### Key Platform Objectives

1. **Zero-P0 Security Before Real PHI:** Remediate RBAC bypass, non-expiring JWTs, cross-domain cookie/CSRF flaws, plaintext encryption fallback, unpeppered phone hashes, unverified webhooks, and missing rate limits prior to real patient onboarding (Phase 0).
2. **Private, Sovereign Clinical AI:** Self-host **MedGemma 2** inside our private VPC behind a read-only, `doctorScope`-scoped tool layer and API-enforced clinician sign-off—keeping clinical PHI off third-party LLM APIs.
3. **All-Age Clinical Inclusivity:** Serve general medicine and multi-specialty outpatient clinics for patients of all ages and genders (adults, seniors, women, men, children).
4. **Accessibility & UI Consistency:** Maintain WCAG 2.2 AA contrast ratios, visible `:focus-visible` outlines, reduced-motion support, and token-driven design foundations (`src/tokens.css`, `src/sanjeevani-theme.css`).
5. **Pragmatic Phased Scaling:** Match cloud cost and operational tooling to clinic maturity rather than deploying heavy enterprise stacks prematurely for a single-clinic MVP.

### Core Capabilities & Status

| Capability | Business Value | Status |
| --- | --- | --- |
| **Sanjeevani AI Workspace (`/`, `/ai-chat`)** | `Namaste` hub, 4 quick workflows, floating composer dock with patient attachment, human-review disclaimer | **Partial** (UI/draft composer live; **self-hosted MedGemma 2** + tool layer + sign-off gate **Planned**) |
| **Patient Registration & Directory (`/patients`, `/register-form`)** | Self-service and staff intake, duplicate checks, contact hashing/encryption | **Partial** (live; HMAC pepper, Turnstile, `male/female/other/unknown` enum **Planned**) |
| **Scheduling & OPD Token Queue (`/appointments`, `/queue`, `/clinic-display`)** | Online/walk-in token pools, per-doctor caps, check-in/out, public waiting-room display | **Partial** (live; Postgres `token_counters` + 50-parallel test **Planned**) |
| **E-Prescription & MRD (`/clinical-entry`)** | Multi-step consultation wizard, vitals, ICD-10 diagnosis, Rx builder, 1-click templates, printable Rx | **Partial** (live; S3 pre-signed URLs + Rx reg-no/signature audit **Planned**) |
| **Staff & Clinical Roster (`/doctors`)** | 4-KPI duty bar, segmented tabs, live status/ETA broadcasts, weekly schedule, CSV export | **Implemented** |
| **Bot, Reminders & Feedback Hub (`/bot-interactions`, `/notifications`, `/feedback`)** | Automated WhatsApp queue (30s), 8:00 AM daily reminders enqueued natively in code (`watiService.js`), feedback | **Partial** (n8n removed; worker split, lease claiming, HMAC webhooks, opt-out **Planned**) |
| **Analytics & Auditability (`/dashboard`, `/analytics`, `/settings`)** | Live KPIs, clinician snapshots, config, audit logs | **Partial** (live; immutable Postgres audit + hash chaining **Planned**) |
| **Clinical Templates (`/templates`)** | Reusable note/care-advice/diagram/referral templates; legacy `/master-data` CRUD UI & routes removed; read-only Rx autocomplete retained | **Implemented** |
| **ABDM / ABHA Exchange** | National health ID verification and FHIR record exchange | **Planned** (Phase 3) |

---

## 2. System Architecture Overview

### 2.1 High-Level Architecture

```mermaid
flowchart LR
    subgraph Clients["Client Layer"]
        WEB["Sanjeevani Web App (React 19 + Vite)"]
        PUB["Public Flows (/register-form, /feedback-form, /clinic-display)"]
        WA["Patients via WhatsApp"]
    end

    subgraph Edge["Edge & Same-Site Ingress"]
        CDN["Vercel Edge (app.clinic.com + /api rewrite OR api.clinic.com)"]
        GW["TLS 1.3 Reverse Proxy / WAF / Turnstile"]
    end

    subgraph VPC["Private VPC Network"]
        API["Express 5 API Service (Stateless)"]
        WRK["Dedicated Worker Service (Cron + Queue Lease Claimer)"]
        TOOLS["Read-Only AI Tool Layer (doctorScope-scoped)"]
        AI["AI Inference Service\n(Self-Hosted MedGemma 2, Private Subnet)"]
        PG[("PostgreSQL / Prisma 6\nSystem of Record + New Tables Day One")]
        MONGO[("MongoDB / Mongoose 9\nLegacy Store (Cut-over Phase 2)")]
        REDIS[("Redis\nCache, Rate Limits, BullMQ (Phase 2)")]
        OBJ[("Private S3 / R2 Bucket\nAttachments (SSE-KMS, Pre-Signed URLs)")]
    end

    subgraph Ext["Approved External Gateways"]
        WATI["WATI / WhatsApp Cloud API (Opt-in Verified)"]
        ABDM["ABDM / ABHA Gateway (Phase 3, FHIR)"]
    end

    WEB --> CDN --> GW --> API
    PUB --> CDN
    WA --> WATI --> GW
    API --> PG
    API --> MONGO
    API --> REDIS
    API --> OBJ
    API --> TOOLS --> AI
    TOOLS --> PG
    API --> WRK
    WRK --> PG
    WRK --> WATI
    API -. "Phase 3" .-> ABDM
```

> **Automation Decision (Code-Only — No n8n):** All PHI-handling clinic automations (24h/2h appointment reminders, doctor-late broadcasts, confirmations, bot replies) run directly in **native Node.js code** (`cronJobs.js` → `WhatsAppMessageQueue` → `messageQueueService.js` → `watiService.js`). The legacy hardcoded `n8n` webhook POST was removed from `cronJobs.js`, eliminating an unnecessary external processor, reducing infrastructure/patching surface, and enabling full Git review, Jest testing, consent checks, and retry handling. *(Non-PHI marketing flows may use external automation only if separately approved.)*

### 2.2 Layered Architecture Pattern

1. **Presentation Layer (`Hospital-ERP-forentend/src`) — `Implemented`:** Lazy-loaded React 19 pages (`src/pages/*`), shared components (`src/components/*`), Axios client (`src/api/index.js`), auth helpers (`src/utils/auth.js`), design tokens (`src/tokens.css`, `src/sanjeevani-theme.css`).
2. **Routing & Middleware Layer (`backend/src/middleware`, `*.routes.js`) — `Partial`:** `helmet`, `corsMiddleware`, JSON parsing, `cookie-parser`, `morgan` (dev), Joi validation (`validate.js`), JWT auth (`auth.js`, `jwtOnly.js`), RBAC (`rbac.js` — `P0` fix in Phase 0).
3. **Controller / Application Layer (`*.controller.js`, `*.validator.js`) — `Implemented`:** Request parsing, `doctor_id` scoping (`utils/doctorScope.js`), audit hooks (`utils/audit.js`), standardized JSON envelopes.
4. **Domain Service & Async Layer (`backend/src/services/*`) — `Partial`:** `cronJobs.js`, `messageQueueService.js`, `doctorLateWorkflow.js`, `watiService.js` *(extract from `app.js` into standalone `src/worker.js`)*.
5. **Data Access Layer (`backend/src/models/*`, `backend/prisma/schema.prisma`) — `Partial`:** Direct ORM calls in controllers *(Repository pattern planned in Phase 2)*.

### 2.3 Multi-Tenant Architecture

- **Current State (`Implemented` — Single-Tenant):** One clinic per deployed backend/database pair; logical clinician scoping via `doctor_id` (`utils/doctorScope.js`).
- **Target State (`Planned` — Phase 3):**
  1. Resolve `tenant_id` strictly from signed JWT claims or verified API Gateway subdomain—never from client headers/body.
  2. **Pooled Standard Tier (PostgreSQL):** Add `tenant_id` to every table and enforce **Row-Level Security (RLS)** via `SET LOCAL app.current_tenant`.
  3. **Siloed Enterprise Tier:** Dedicated cluster per large hospital group via cached connection registry.
  4. **Tenant Namespacing:** Scope configs, templates, WhatsApp sender IDs, S3 prefixes (`tenants/{tenant_id}/...`), and KMS keys per tenant.
  5. **Noisy-Neighbor Protection:** Per-tenant API rate limits, partitioned message queues, and MedGemma 2 concurrency quotas.

### 2.4 PHI Data-Flow Diagram

```mermaid
flowchart LR
    P["Patient / Clinician Browser"] -- "TLS 1.3 (PII/PHI)" --> V["Vercel Edge (Static UI only — zero PHI stored)"]
    P -- "TLS 1.3 + Same-Site Cookie + CSRF" --> A["Express 5 API (Private VPC)"]
    A -- "AES-256-GCM + HMAC phone pepper" --> DB[("PostgreSQL / Legacy MongoDB (TDE)")]
    A -- "Pre-signed URL (<=5m TTL)" --> S3[("Private S3 / R2 (SSE-KMS)")]
    A -- "Stays inside private VPC; de-identified clinical fields only" --> AI["Self-Hosted MedGemma 2 (No external LLM processor)"]
    A -- "Minimum necessary metadata (name, slot, template ID)" --> Q["Native Node.js Worker + Queue"]
    Q -- "HTTPS + Opt-in verified" --> W["WATI / WhatsApp Cloud API (DPA required)"]
    A -- "Redacted, hash-chained event" --> AU[("Immutable audit_logs & ai_audit_logs (Postgres + S3 Lock)")]
```

**PHI Boundary Rules:**
1. Zero PHI is cached at Vercel CDN edge or stored in `localStorage` beyond minimal UI display state.
2. **Self-hosted MedGemma 2 remains strictly inside our private VPC**, removing external LLM vendors from the PHI sub-processor path; only de-identified clinical fields (age category, sex, vitals, symptoms, active meds) are sent inside prompts.
3. Outbound WhatsApp messages carry minimum necessary scheduling metadata—never diagnoses, lab values, or prescriptions in plaintext WhatsApp text.
4. Logs, Sentry events, and audit records mask phone numbers, emails, and tokens prior to emission.

---

## 3. Domain Model & Data Architecture

### 3.1 Core Entity Relationships

```mermaid
erDiagram
    ADMIN ||--o{ AUDIT_LOG : records
    DOCTOR ||--o{ DOCTOR_AVAILABILITY : configures
    DOCTOR ||--|| DOCTOR_TOKEN_CONFIG : owns
    DOCTOR ||--o{ TOKEN_COUNTER : allocates
    DOCTOR ||--o{ APPOINTMENT : conducts
    DOCTOR ||--o{ MRD : authors
    DOCTOR ||--o{ AI_AUDIT_LOG : triggers

    PATIENT ||--o{ APPOINTMENT : books
    PATIENT ||--o{ MRD : owns
    PATIENT ||--o{ CONSENT_LOG : grants
    PATIENT ||--o{ AI_AUDIT_LOG : referenced_by
    PATIENT ||--o{ FEEDBACK : submits
    PATIENT ||--o{ BOT_SESSION : interacts

    SLOT ||--o{ SLOT_AVAILABILITY : defines
    APPOINTMENT ||--o| MRD : produces
    APPOINTMENT ||--o| SLOT_AVAILABILITY : reserves
    APPOINTMENT ||--o{ FEEDBACK : references

    MRD ||--o{ ATTACHMENT_METADATA : links
    DOCTOR ||--o{ CLINICAL_TEMPLATE : uses
    CLINICAL_MASTER ||--o{ MRD : supplies_rx_terms
    REFERRING_DOCTOR ||--o{ MRD : receives_referral

    EMPLOYEE ||--o{ CREDENTIAL : holds
    EMPLOYEE ||--o{ LEAVE_BALANCE : tracks
    EMPLOYEE ||--o{ LEAVE_REQUEST : submits
    LEAVE_TYPE ||--o{ LEAVE_BALANCE : defines
    LEAVE_TYPE ||--o{ LEAVE_REQUEST : classifies
    EMPLOYEE ||--o{ ATTENDANCE_RECORD : logs
    EMPLOYEE ||--o{ SHIFT_ASSIGNMENT : assigned
    SHIFT ||--o{ SHIFT_ASSIGNMENT : defines
    DOCTOR ||--o{ PAYOUT_RULE : configures
    DOCTOR ||--o{ PAYOUT_STATEMENT : receives
    EMPLOYEE ||--o{ EMPLOYEE_DOCUMENT : stores
    DOCTOR ||--o| EMPLOYEE : links_to
```

1. **Admin (1) → (N) AuditLog:** Tracks operator identity, action, entity, IP hash, and sequential SHA-256 hash chain.
2. **Doctor (1) → (N) DoctorAvailability & (1) ↔ (1) DoctorTokenConfig:** Weekly schedules, session hours, and daily online/walk-in caps.
3. **Doctor (1) → (N) TokenCounter (`Postgres day one`):** Atomic daily sequence keyed by `(doctor_id, date_key, token_pool)`.
4. **Doctor (1) → (N) Appointment (N) ← (1) Patient:** Links clinician, patient, date, pool, and atomic token number.
5. **Appointment (1) ↔ (0..1) MRD → (N) AttachmentMetadata (`Postgres day one`):** Stores S3/R2 object keys, MIME type, size, and SHA-256 checksum—zero Base64 blobs in DB.
6. **Patient (1) → (N) ConsentLog (`Postgres day one`):** Captures DPDP notice version, purpose (`care_delivery`, `whatsapp_reminders`, `ai_drafting`), minor guardian verification fields, timestamp, and grant/withdraw state.
7. **Doctor/Patient → AI_AUDIT_LOG (`Postgres day one`):** Records `clinician_id`, `patient_ref_id`, `model_id`, `model_version`, de-identified prompt/output digest, tool calls executed, token count, latency, and sign-off status.
8. **HRM Domain Entities (`Postgres day one` — `Planned`, single-clinic only):** `EMPLOYEE`, `CREDENTIAL`, `LEAVE_TYPE`, `LEAVE_BALANCE`, `LEAVE_REQUEST`, `HOLIDAY`, `ATTENDANCE_RECORD`, `SHIFT`, `SHIFT_ASSIGNMENT`, `PAYOUT_RULE`, `PAYOUT_STATEMENT`, and `EMPLOYEE_DOCUMENT` extend existing `Admin`/`Doctor` identities without adding any MongoDB collections (`ADR-001`). **Multi-clinic HR settings are explicitly out of scope.**

### 3.2 Database Schema Design & Consolidation Decision

**Binding Decision (`ADR-001`):**
- **PostgreSQL (Prisma 6) is the single System of Record.**
- **All new tables (`consent_logs`, `token_counters`, `ai_audit_logs`, `attachment_metadata`, plus HRM tables `employees`, `credentials`, `leave_requests`, `attendance_records`, `shifts`, `payout_statements`, `employee_documents`) are created in PostgreSQL from day one**—zero new MongoDB collections may be added.
- **No double work:** Rather than building `token_counters` and the inclusive `gender` enum in MongoDB and rewriting them later, the **MongoDB → PostgreSQL transactional cut-over is pulled forward into Phase 2** alongside the repository refactor.

**Updated Cut-Over Schedule:**
- **Phase 0–1 (Immediate):** Create `consent_logs`, `token_counters`, `ai_audit_logs`, and `attachment_metadata` directly in PostgreSQL. Freeze all new MongoDB schemas/features.
- **Phase 2 (Target: Q2 2027):** Implement repositories, migrate remaining MongoDB transactional data (`patients`, `appointments`, `mrd`, `doctors`) via idempotent `scripts/migrate_mongo_to_postgres.js` with checksum parity, apply the new `gender` enum directly in Postgres, run 2-week shadow verification, and cut over writes.
- **Phase 2 Exit / Q3 2027:** Archive final encrypted MongoDB snapshot to cold storage and decommission MongoDB.

**Atomic Token Issuance (PostgreSQL, Single Mechanism):**
- Execute booking + token increment inside a single `prisma.$transaction` using a locked counter row (`INSERT ... ON CONFLICT DO UPDATE SET seq = token_counters.seq + 1 RETURNING seq`) or `pg_advisory_xact_lock(hashtext(doctor_id || ':' || date_key || ':' || token_pool))`.
- **Mandatory CI test:** Fire **50 parallel bookings** for the same doctor/date/pool and assert **zero duplicate tokens, zero gaps, and exact count = 50**.

**Index Verification at Startup:**
- Keep `autoIndex: false` in runtime code; run index migrations inside CI/CD.
- Add a boot-time assertion verifying required PostgreSQL/MongoDB indexes exist before readiness turns green (fail startup if missing).

### 3.3 Inclusive Demographics, Consent Log & Prescription Validity

1. **Gender Enum (`Planned` — Phase 2 Postgres schema):** Replace legacy `['boy', 'girl', null]` with **`['male', 'female', 'other', 'unknown']`** (migrating `'boy'` → `'male'`, `'girl'` → `'female'`) plus dynamically computed **`age_category`** from `dob` (`neonate`, `infant`, `child`, `adolescent`, `adult`, `senior`).
2. **ABDM / ABHA Identifiers (`Planned` — Phase 3):** Nullable unique `abha_number` (14-digit) and `abha_address` fields on `patients` to support FHIR-based exchange.
3. **Consent Log (`Planned` — Phase 1, Postgres day one):** Append-only `consent_logs` with `patient_id`, `purpose`, `notice_version`, `status` (`GRANTED`/`WITHDRAWN`), `channel`, `is_minor`, `guardian_name`, `guardian_relation`, `verification_method`, `captured_by`, `ip_hash`, `created_at`.
4. **Indian Prescription Validity Checklist (`Partial` — audit `ClinicalEntry.jsx` print window):** Every printed/exported prescription **must** include:
   - Clinic name, address, contact details
   - Prescribing doctor's **full name**, **qualification**, and **State Medical Council / NMC registration number**
   - **Digital or wet signature** field (and clinician stamp area for print)
   - Date & time of consultation
   - Patient full name, **age**, **sex**, and patient ID (ABHA when available)
   - Drug **generic/brand name**, strength, dosage form, route, frequency, duration, quantity, and special instructions

---

## 4. Core Functional Modules

| Module | Backend Mount | Frontend Route | Core Responsibilities | Status |
| --- | --- | --- | --- | --- |
| **Auth & Admin** | `/api/auth`, `/api/admin` | `/login`, `/admins` | Login, JWT/refresh rotation, lockout, reset, RBAC | **Partial** (`P0` RBAC/expiry fixes) |
| **Patients** | `/api/patients` | `/patients`, `/register-form` | Intake, search, profile, encryption/HMAC lookup | **Partial** (`P0` pepper/Turnstile; `P2` gender enum) |
| **Appointments & Queue** | `/api/appointments`, `/api/slots`, `/api/token-config` | `/appointments`, `/queue`, `/clinic-display` | Multi-channel bookings, atomic tokens, check-in/out, wait times | **Partial** (Postgres `token_counters` + 50x test) |
| **Doctors & Roster** | `/api/doctors`, `/api/doctor` | `/doctors` | 4-KPI roster, duty status, ETA delays, schedules, CSV export | **Implemented** |
| **MRD & E-Prescription** | `/api/mrd` | `/clinical-entry` | Consultation wizard, vitals, ICD-10, Rx, print window | **Partial** (S3 URLs + Rx reg-no/sig check) |
| **Clinical Templates & Catalog** | `/api/clinical` | `/templates` | Template CRUD + read-only Rx autocomplete (`/medicines`, `/icd10`, etc.); `/master-data` removed | **Implemented** |
| **Bot, WhatsApp & Reminders** | `/api/bot`, `/api/messages`, `/api/reminders` | `/bot-interactions` | Unregistered inquiries, 30s native queue, reminders, `watiService.js` | **Partial** (worker split, lease lock, HMAC, opt-out) |
| **Notifications & Feedback** | `/api/notifications`, `/api/feedback` | `/notifications`, `/feedback`, `/feedback-form` | Unread alerts, escalations, feedback reports | **Implemented** |
| **Analytics & System** | `/api/analytics`, `/api/reports`, `/api/audit`, `/api/config`, `/api/system` | `/dashboard`, `/analytics`, `/settings` | KPIs, trends, health, config, audit logs | **Partial** (immutable Postgres audit chain) |
| **Sanjeevani AI Workspace** | Planned `/api/v1/ai/*` → private MedGemma 2 | `/`, `/ai-chat` | `Namaste` hub, quick cards, composer dock, draft sign-off | **Partial** (UI live; **MedGemma 2** service **Planned**) |
| **HRM & Payroll Integration** | Planned `/api/v1/hr/*` | `/hr` (+ `/doctors` integration) | Employee master, credentials, attendance, leave, shifts, document vault, doctor payouts, payroll export | **Planned** (post Phase 0 & first production go-live) |

### 4.1 Tiered HRM Module & Clinic Operational Hooks — *`Planned`*

> **Scope Discipline:** HRM is a **new internal product area** for our own clinics. Do **not** begin implementation before Phase 0 security blockers (`R-01` RBAC) are closed and **first production go-live** completes.

#### Tier 1 — Build First (Reuses Existing Models)
1. **Employee Master:** Staff profile, designation, department, joining date, reporting manager, employment type (`FULL_TIME`, `PART_TIME`, `VISITING_CONSULTANT`, `CONTRACT`) — links logically to `Admin` & `Doctor`.
2. **Credential & Licence Tracking:** NMC / State Medical Council registration number & expiry, nursing council registration, pharmacist & lab technician licences, BLS/ACLS certificates; automated **60 / 30 / 7-day expiry alerts**; **blocks prescription sign-off and AI draft confirmation** if registration lapses (Section 3.3).
3. **Attendance:** Check-in/out via web, mobile, QR, or PIN (restricted by clinic IP / geofence), late marks, and manager-approved manual edits. *(Avoid biometric fingerprint/face capture unless privacy counsel explicitly approves.)*
4. **Leave Management:** Leave types (casual, sick, earned, comp-off), balances, approval workflow, holiday calendar. Approved leave **automatically closes OPD slots and triggers WhatsApp rescheduling**.
5. **Shift & Duty Roster:** Morning/evening/night shifts for nurses, reception, and lab; swap requests, overtime, conflict detection — extends `/doctors` weekly schedule & KPI bar.
6. **Document Vault:** Offer letters, ID proofs, qualification certificates, and signed policies stored in private object storage (S3/R2) via pre-signed URLs (Section 3.2).

#### Tier 2 — Payroll, Doctor Payouts & Compliance
1. **Doctor Payouts (Clinic Differentiator):** Calculates visiting consultant fees (per-consultation or revenue-share) directly from completed appointments (`token_status = 'COMPLETED'`), generating monthly statements and TDS tracking.
2. **Payroll Integration / Export (Preferred First Release):** Export a monthly validated attendance/leave/payout input file (CSV or API) to **Zoho Payroll / greytHR / Razorpay Payroll / Keka** instead of maintaining an in-house statutory engine (`ADR-007`).
3. **Statutory Settings (⚠️ CA Review Required):** PF, ESI, Professional Tax (state slabs, e.g., Maharashtra), TDS, gratuity, and bonus depend on headcount and wages—confirm rules with the CA firm before configuring.
4. **Reimbursements, Advances & Full-and-Final:** Claim submission, approval, deduction schedules, notice period, dues, and exit clearance checklist.

#### Tier 3 — Hiring, Growth & Governance
- **Recruitment & Onboarding:** Openings, lightweight ATS, interview feedback, templated offer letters, onboarding checklist.
- **Training & CME Tracking:** Doctor CME credits plus mandatory infection control, fire safety, biomedical waste, and data privacy completions.
- **Performance:** Goals, periodic reviews, and clinic KPIs (patients seen, average consult time, feedback rating) visible **only to the individual and their manager** (never as a public leaderboard).
- **Disciplinary & Grievance Register:** Internal complaints, including the **Internal Committee (POSH)** process where legally applicable ⚠️.
- **Employee Self-Service, Assets & Policies:** Payslips, leave balances, roster, document downloads, policy acknowledgments with read receipts, asset tracking, and automated exit access revocation.

#### 6 Clinic-Native Operational Hooks
1. **Leave → Patients:** Approved leave blocks OPD slots, notifies/reschedules affected patients via WhatsApp queue, and updates `/clinic-display`.
2. **Roster → Queue:** Active on-duty staff drive which counters and rooms appear in the token system.
3. **Credentials → Clinical Actions:** Expired registration blocks prescription sign-off and AI draft confirmation in the API.
4. **Productivity → Payroll:** Completed appointment/consultation counts feed doctor payout statements automatically.
5. **Joiner / Leaver → Access:** Creating or exiting an employee provisions or disables login and revokes refresh tokens immediately (via `token_version++`).
6. **Staffing Forecast:** Appointment volume trends suggest recommended daily reception and nursing headcount.

---

## 5. Secure API Architecture & Versioning

1. **API Versioning Policy (`Planned` — Phase 1):** Canonical prefix **`/api/v1/*`** alongside legacy `/api/*` aliases during transition; breaking changes require `/api/v2`; deprecations emit `Deprecation: true` and `Sunset` headers with a minimum **90-day** migration window.
2. **Deny-by-Default Auth & RBAC (`Partial` — `P0` Phase 0):** Tag every router explicitly as `Public`, `Webhook`, or `Authenticated`; default is **Authenticated + RBAC required**. Add an automated Jest router-stack test that **fails CI** if any non-allowlisted route lacks `auth` + `authorize(roles)` matching the matrix in Section 9.3.
3. **Same-Site Cookies & CSRF Protection (`Partial` — `P0` Phase 0):**
   - *Why separate domains break cookies:* If the frontend (`*.vercel.app`) and API (`api.otherdomain.com`) sit on **different registrable domains**, session cookies become **third-party cookies**—blocked automatically by Safari and Brave—and `SameSite=Strict` cookies are **never sent on cross-site requests**.
   - *Required Fix:* Host both on **one registrable domain** (`app.clinic.com` and `api.clinic.com` with `COOKIE_DOMAIN=.clinic.com`, `SameSite=Lax`, `HttpOnly`, `Secure`) **OR** proxy `/api/*` through **Vercel rewrites** so requests stay strictly same-origin. **Then** layer a **CSRF double-submit token** (`X-CSRF-Token` header verified server-side) and strict `Origin` header validation on every state-changing request (`POST`/`PATCH`/`PUT`/`DELETE`).
4. **Rate Limiting & Bot Mitigation (`Partial` — `P0` Phase 0):** Mount `express-mongo-sanitize` and global `express-rate-limit` (`120 req/min/IP` authenticated, `30 req/min/IP` public); strict limiters (`5–10 req/15 min/IP`) on login, OTP, reset, and public forms; server-side **Cloudflare Turnstile** on `/register-form` and `/feedback-form`.
5. **Webhook Verification & Idempotency (`Planned` — `P0` Phase 0):** Verify HMAC-SHA256 signature + timestamp skew (`≤5 min`) on all inbound WATI webhooks; enforce unique `Idempotency-Key` / provider `message_id` to stop replay duplicates.
6. **HR & Payroll Security Zone (`/api/v1/hr/*` — `Planned`):** Strict rate limiting (`30 req/min/user`), isolated RBAC (`hr_manager`, `payroll_admin`, and self-service `employee` only — `admin` does **not** automatically access salary), mandatory step-up MFA on payroll exports/bank-detail edits, and immutable audit logging on **every salary view, salary edit, and attendance correction** (including approver ID).
7. **Headers, Docs & Payload Bounds (`Partial`):** Enable strict production CSP in `helmet`; gate or disable `/api-docs` Swagger UI in production; lower `express.json` limit from `10mb` → `1mb` after S3 upload migration.
8. **Standard Error Response:** `{ "success": false, "error_code": "...", "request_id": "uuid-v4", "message": "Non-sensitive recovery message" }`.

---

## 6. Technical Stack & Environment Inventory

### 6.1 Backend Technology Stack

| Layer | Technology | Version | Purpose | Status |
| --- | --- | --- | --- | --- |
| Runtime | **Node.js (LTS)** | **`>= 22.0.0`** (`22.x` / `24.x` LTS; **drop EOL Node 18**) | Async server runtime | **Partial** (update `engines` in `package.json`) |
| Framework | Express | `^5.2.1` | Modular REST API routing | **Implemented** |
| System of Record | PostgreSQL + Prisma | `^6.4.1` | Clinical catalog, templates, **all new tables day one**, cut-over target | **Partial** |
| Legacy Operational DB | MongoDB + Mongoose | `^9.2.1` | Legacy store (sunset Phase 2) | **Implemented** |
| AI Inference | **Self-Hosted MedGemma 2** | Pinned digest | Private-VPC clinical drafting & read-only tools | **Planned** (Phase 2) |
| Automation | **Native Node.js Queue (`cronJobs.js` + `messageQueueService.js`)** | Built-in | In-code clinic reminders & delay workflows (`n8n` removed) | **Implemented** |
| Validation | Joi | `^18.0.2` | Request schema validation | **Implemented** |
| Auth & Security | Helmet, CORS, bcryptjs, jsonwebtoken, cookie-parser | `^8.1.0`, `^2.8.6`, `^3.0.3`, `^9.0.3`, `^1.4.7` | Security headers, hashing, JWT cookies | **Partial** |
| Limits & Sanitization | express-rate-limit, express-mongo-sanitize | `^8.2.1`, `^2.2.0` | DoS & NoSQL injection guard | **Partial** (not wired globally) |
| Scheduling & HTTP | node-cron, Axios | `^4.2.1`, `^1.13.5` | Cron reminders & HTTP clients | **Implemented** |
| Docs & Logging | swagger-jsdoc, swagger-ui-express, Morgan | `^6.2.8`, `^5.0.1`, `^1.10.1` | OpenAPI docs & HTTP logs | **Implemented** |
| Testing & Dev | Jest, Supertest, Nodemon | `^30.2.0`, `^7.2.2`, `^3.1.11` | Unit/API tests & hot reload | **Partial** |

### 6.2 Frontend Technology Stack

| Layer | Technology | Version | Purpose | Status |
| --- | --- | --- | --- | --- |
| UI Framework | React + React DOM | `^19.2.4` | Component-driven clinical dashboard | **Implemented** |
| Bundler / Dev Server | **Vite** | `^7.3.1` | HMR dev server (`/api` proxy → `:5000`) & builds | **Implemented** |
| Vite React Plugin | **`@vitejs/plugin-react`** | `^5.1.4` | JSX transform & Fast Refresh | **Implemented** |
| Routing | React Router DOM | `^7.13.0` | Lazy-loaded SPA routing | **Implemented** |
| HTTP Client | Axios | `^1.13.5` | Centralized API layer (`src/api/index.js`) | **Implemented** |
| Charts | Recharts | `^3.8.1` | Analytics charts | **Implemented** |
| Icons & Export | Lucide React, `@ant-design/icons`, `xlsx` | `^0.574.0`, `^6.2.2`, `^0.18.5` | Accessible icons & Excel/CSV export | **Implemented** |
| Design System | CSS Token Architecture | `src/tokens.css`, `src/sanjeevani-theme.css` | `Inter Variable`, WCAG 2.2 AA contrast, focus-visible, reduced motion | **Implemented** |
| Hosting | Vercel (`vercel.json` SPA rewrites) | Production | Edge CDN hosting + `/api` proxy option | **Implemented** |

### 6.3 Environment Variable Inventory (Names Only)

| Scope | Variable Name | Required | Purpose | Status |
| --- | --- | --- | --- | --- |
| Backend | `PORT`, `NODE_ENV` | Yes | Server port (`5000`) and runtime mode | **Implemented** |
| Backend | `MONGODB_URI`, `DATABASE_URL` | Yes | Legacy MongoDB (until Phase 2) & PostgreSQL System of Record | **Implemented** |
| Backend | `JWT_SECRET`, `JWT_REFRESH_SECRET` | Yes | Separate signing secrets for access & refresh tokens | **Partial** (add refresh secret) |
| Backend | `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_TTL_DAYS` | Yes (`P0`) | Enforce `15m`/`30m` access timeout & rotating refresh TTL | **Partial** |
| Backend | `ENCRYPTION_KEY`, `ENCRYPTION_KEY_VERSION` | Yes (`P0`) | AES-256-GCM key (fail fast if unset) + active version prefix (`v1`) | **Partial** |
| Backend | `PHONE_HASH_PEPPER` | Yes (`P0`) | External secret pepper for HMAC-SHA256 mobile lookup | **Planned** |
| Backend | `CORS_ORIGINS`, `COOKIE_DOMAIN` | Yes (`P0`) | Explicit origin allowlist & same-site cookie domain (`.clinic.com`) | **Planned** |
| Backend | `WEBHOOK_HMAC_SECRET`, `TURNSTILE_SECRET_KEY` | Yes (`P0`) | Inbound WATI HMAC verification & Turnstile validation | **Planned** |
| Backend | `CLINIC_NAME`, `CLINIC_ADDRESS`, `CLINIC_PHONE` | Yes | Clinic metadata for templates & Rx prints | **Implemented** |
| Backend | `WATI_API_KEY`, `WATI_BASE_URL`, `WATI_PHONE_ID` | Prod | WATI WhatsApp integration credentials | **Implemented** |
| Backend | `S3_BUCKET`, `S3_REGION`, `REDIS_URL`, `SENTRY_DSN` | Phase 1–2 | Private attachments, cache/BullMQ, error tracking | **Planned** |
| **Backend (MedGemma 2)** | `AI_INFERENCE_URL` | Phase 2 | Private-VPC inference endpoint (e.g., vLLM / TGI internal DNS) | **Planned** |
| **Backend (MedGemma 2)** | `AI_MODEL_ID` | Phase 2 | Model identifier (e.g., MedGemma 2 variant) | **Planned** |
| **Backend (MedGemma 2)** | `AI_MODEL_VERSION` | Phase 2 | Pinned immutable image/weights digest for audit & rollback | **Planned** |
| **Backend (MedGemma 2)** | `AI_TIMEOUT_MS` | Phase 2 | Hard request timeout before graceful fallback (e.g., `15000`) | **Planned** |
| **Backend (MedGemma 2)** | `AI_ENABLED` | Phase 2 | Runtime **kill switch** (`true`/`false`) to disable AI immediately | **Planned** |
| **Backend (MedGemma 2)** | `AI_INFERENCE_AUTH_SECRET` | Phase 2 | Service-to-service mutual secret/token between API and inference pod | **Planned** |
| Frontend | `VITE_API_BASE_URL`, `VITE_ENABLE_REMOTE_FALLBACK` | Yes / Opt | API base URL (prefer `/api` rewrite) & fallback flag | **Implemented** |
| Frontend | `VITE_TURNSTILE_SITE_KEY` | Phase 0 | Public Turnstile site key for intake & feedback forms | **Planned** |

### 6.4 DevOps & Infrastructure

1. **Remove POSIX-only `postinstall` (`P0`):** Delete `chmod +x node_modules/.bin/vite || true` from frontend `package.json` (breaks Windows `npm install`).
2. **Phase 1 (Lean PaaS):** Render / Railway / AWS App Runner + Managed Postgres + Vercel (with `/api` rewrite or same-domain subdomain) + private S3/R2 + Sentry + Better Stack uptime.
3. **Phase 4 (Enterprise):** Terraform-managed Amazon EKS, AWS KMS, HashiCorp Vault, Multi-AZ RDS, and private GPU node pool for MedGemma 2.

---

## 7. Implementation Patterns & Self-Hosted MedGemma 2 Controls

### 7.1 Repository Pattern — *`Planned` (Phase 2)*
Extract raw ORM calls into `*.repository.js` (`findByPatientId`, `allocateTokenAtomic`, `claimQueueJob`), decoupling business logic from database drivers and simplifying Jest unit testing.

### 7.2 Service Layer Pattern — *`Partial`*
Expand existing `services/` (`cronJobs.js`, `messageQueueService.js`, `doctorLateWorkflow.js`, `watiService.js`) so multi-step transactional writes run in dedicated `*.service.js` modules while controllers remain thin HTTP adapters.

### 7.3 Dependency Injection — *`Planned` (Phase 2)*
Adopt factory injection (`createAppointmentService({ appointmentRepo, tokenRepo, queue, audit })`) for deterministic tests and tenant-scoped connections.

### 7.4 Error Handling Strategy — *`Partial`*
Global `middleware/error.js` maps `ValidationError` (`400`), duplicate key (`409`), and JWT errors (`401`); frontend `ErrorBoundary.jsx` catches render errors. Add typed `AppError` classes, `X-Request-Id` correlation headers, and Sentry scrubbing.

### 7.5 Event-Driven Architecture & Worker Isolation — *`Partial` (`P1` Phase 1)*
Extract `initCronJobs()` and the 30s queue poller out of `app.js` into a standalone **`src/worker.js`** singleton process so scaling API instances never triggers duplicate 8:00 AM reminders. Claim queue jobs atomically (`FOR UPDATE SKIP LOCKED` in Postgres or lease-locked `PROCESSING` state with 60s expiry). Upgrade to **BullMQ + Redis** (with DLQ + exponential backoff) in Phase 2.

### 7.6 Self-Hosted MedGemma 2 Clinical AI Architecture — *`Planned` (Phase 2)*

> **Intended-Use Statement (Initial AI Launch — Documentation Assistance Only):**  
> *"Sanjeevani AI is intended solely as a clinical documentation and chart-summarization assistant for licensed healthcare professionals. It drafts structured notes and summarizes existing patient records strictly for human clinician review and sign-off. It is **not** intended to independently diagnose diseases, recommend treatments, interpret diagnostic medical images, or replace professional clinical judgment."*
>
> **CDSCO Function-Based Boundary (21 July 2026 Guidance, MDR 2017):**  
> Under CDSCO's final Guidance on Medical Device Software, **registers, tokens, scheduling, reminders, plain MRD**, and conservative documentation drafting fall outside or at the lower end of medical device classification depending on intended use—provided marketing avoids claims like *"diagnose"* or *"recommend treatment"*. **Diagnosis suggestions, autonomous drug-interaction decisions, and MedGemma medical-image analysis** are **likely to qualify as Medical Device Software** requiring CDSCO licensing, ISO 13485 QMS, IEC 62304 lifecycle docs, ISO 14971 risk management, clinical evidence (including Indian-population validation where models were validated outside India), ABDM-compliant record exchange, and post-market surveillance. **Do not enable those features without a written regulatory opinion.**

1. **Private Hosting & Sizing:**
   - Deploy **MedGemma 2** as an isolated internal container (vLLM / TGI) inside the private VPC—**zero public ingress**, authenticated via `AI_INFERENCE_AUTH_SECRET` + NetworkPolicy restricting callers strictly to the API service.
   - **Hardware tiers:**
     - *Full 26B MoE variant:* Dedicated single-GPU node (e.g., L40S 48 GB / A100 40–80 GB) with FP8/AWQ quantization for headroom and predictable latency.
     - *Lean / Small-Clinic Alternative:* Quantized smaller MedGemma variant (e.g., 4B quantized on L4 24 GB / T4 16 GB or on-prem clinic workstation GPU) to control monthly cost while keeping PHI local.
2. **Model Licence Verification:**
   - Legal/engineering **must** review and archive the **Health AI Developer Foundations / Gemma licence terms** (including clinical use restrictions, attribution, prohibited-use clauses, and redistribution rules) before production deployment.
3. **Read-Only, `doctorScope`-Scoped Tool Layer:**
   - MedGemma 2 **cannot** query databases directly or mutate records. All lookups flow through a typed **read-only tool layer** enforcing the calling clinician's JWT `doctorScope` / `tenant_id` (e.g., `getDeidentifiedPatientSummary`, `lookupDrugInteractions`, `fetchRecentLabFlags`).
   - Tool outputs return strict JSON schemas; write tools (`createPrescription`, `updateMRD`) are **never exposed** to the model.
4. **Prompt-Injection Defense:**
   - Wrap untrusted patient-submitted text (intake remarks, WhatsApp messages, attachment OCR) inside strict structural delimiters marked as data-only.
   - Validate all model responses against strict JSON output schemas; reject tool-call hallucinations or out-of-scope patient IDs at the tool layer.
5. **Model Version Pinning, Kill Switch & Rollback:**
   - Pin weights & inference container by immutable SHA digest (`AI_MODEL_VERSION`); log the exact version on every `ai_audit_logs` row.
   - Support instant rollback to the prior pinned digest and an immediate **`AI_ENABLED=false`** runtime kill switch returning `"AI assistant unavailable — continue manually"`.
6. **Grounding, Evaluation & API-Enforced Sign-Off:**
   - Ground drug-interaction checks against a **verified formulary / interaction database**, never raw model memory.
   - Maintain a clinician-authored **golden evaluation set** with automated hallucination checks run prior to every model/prompt change.
   - Store all outputs in **`ai_audit_logs`** (PostgreSQL day one) and enforce **clinician sign-off in the API**: drafts (`status: 'AI_DRAFT'`) cannot become finalized `MRD` entries without explicit authenticated clinician confirmation (`confirmed_by_clinician_id`, `confirmed_at`, `diff_reviewed: true`).

---

## 8. Performance, Scalability & Testing Strategy

1. **Frontend Bundle Size Budgets (`Partial`):**
   - Route-level `React.lazy` splitting is `Implemented`.
   - Enforce CI bundle-size budgets on gzipped output: **initial entry `≤ 110 kB`**, **`AreaChart` chunk `≤ 120 kB`** (currently `107 kB` gzip / `359 kB` raw), **`ClinicalEntry` chunk `≤ 45 kB`** (currently `32.7 kB` gzip / `140 kB` raw). Target `LCP < 2.5s`, `CLS < 0.1`.
2. **API & Self-Hosted AI Latency Targets (`Planned`):**
   - Standard CRUD APIs: **`p95 < 250ms`**; search endpoints: **`p95 < 400ms`**; health probes: **`< 50ms`**.
   - **MedGemma 2 Inference:** Time-to-first-token (streaming) **`< 1.5s`**; full draft summary **`p95 ≤ 8s`**; hard timeout via `AI_TIMEOUT_MS` (`15s`).
   - **AI Concurrency & Fallback:** Limit **`max 4` concurrent in-flight inference requests** per GPU worker (queue wait cap `5s`); on timeout/overload/kill-switch, return HTTP `503` with graceful UI fallback **`"AI assistant is temporarily unavailable. Continue documenting manually."`** without blocking core OPD workflows.
3. **Database, Caching & Horizontal Scaling:** Mandatory pagination (`limit ≤ 100`), atomic Postgres token locks, S3 attachment offloading, Redis caching (`TTL 5–15 min`), read replicas for analytics (Phase 3), and decoupled `worker.js` so API pods scale independently.
4. **Automated Testing Strategy (`Planned` — Phase 0/1):**
   - **Jest Coverage Minimums:** **`≥ 90%`** line/branch coverage on `auth`, `rbac`, `encryption`, `hmac`, `webhook verification`, and `token allocation`; **`≥ 70%`** across core services.
   - **CI Route-Security Test:** Fails build if any non-public `/api` route lacks `auth` + `authorize(roles)`.
   - **50-Parallel Concurrency Test:** Fires 50 simultaneous bookings on one doctor/date/pool; asserts 0 duplicates, 0 gaps, count = 50.
   - **Playwright E2E Suite (5 Journeys):** Register (`/register-form`), book & check in (`/appointments`), manage roster/delay (`/doctors`), create E-prescription (`/clinical-entry`), and verify print preview fields.

---

## 9. Security Considerations, RBAC Matrix & Risk Register

### 9.0 Scored Risk Register

*(Score = Likelihood [1–5] × Impact [1–5]; max 25.)*

| ID | Risk | L | I | Score | Status | Owner | Mitigation | Target Due |
| --- | --- | :-: | :-: | :---: | --- | --- | --- | --- |
| **R-01** | `rbac.js` bypasses role checks unconditionally | 5 | 5 | **25** | Open | Backend Lead `[assign]` | Deny-by-default `authorize(roles)` + route-stack CI test | Phase 0 |
| **R-02** | Non-expiring JWTs + third-party cookie failure | 4 | 5 | **20** | Open | Backend Lead `[assign]` | `15–30m` TTL, hashed rotating refresh, same-site domain/proxy + CSRF | Phase 0 |
| **R-03** | `encryption.js` plaintext fallback + `aes-256-cbc` | 4 | 5 | **20** | Open | Backend Lead `[assign]` | Fail fast without key; migrate to `aes-256-gcm` + key-version prefix | Phase 0 |
| **R-04** | Plain SHA-256 on 10-digit mobile numbers | 5 | 3 | **15** | Open | Backend Lead `[assign]` | Replace with HMAC-SHA256 + external `PHONE_HASH_PEPPER` | Phase 0 |
| **R-05** | Missing global rate limits, `mongo-sanitize`, Turnstile | 4 | 4 | **16** | Open | Backend Lead `[assign]` | Wire globally + strict login/form limits + Turnstile | Phase 0 |
| **R-06** | Unverified inbound WATI webhooks (replay/spoof) | 3 | 4 | **12** | Open | Backend Lead `[assign]` | HMAC signature + timestamp skew + `message_id` idempotency | Phase 0 |
| **R-07** | Dual-store drift (MongoDB + PostgreSQL) | 4 | 4 | **16** | Open | Tech Lead `[assign]` | New tables Postgres day one; cut-over Phase 2 (Q2 2027) | Phase 2 |
| **R-08** | In-process cron/queue causes duplicate 8 AM sends | 4 | 3 | **12** | Open | Backend Lead `[assign]` | Extract `worker.js` + lease-based row claiming | Phase 1 |
| **R-09** | Base64 attachments risk Mongo 16 MB doc limit | 3 | 3 | **9** | Open | Full-Stack `[assign]` | Pre-signed S3/R2 uploads; metadata-only in Postgres | Phase 1 |
| **R-10** | MedGemma 2 prompt injection via patient text | 3 | 5 | **15** | Open | AI Lead `[assign]` | Delimiter isolation, strict JSON schemas, read-only `doctorScope` tools | Pre-AI Launch |
| **R-11** | Model licence breach or CDSCO SaMD misclassification | 3 | 5 | **15** | Open | Legal / CTO `[assign]` | Archive licence review; obtain CDSCO counsel opinion on CDS vs. SaMD | Pre-AI Launch |
| **R-12** | GPU cost overrun or outage on MedGemma 2 | 4 | 3 | **12** | Open | Ops / CTO `[assign]` | Tiered sizing (quantized alternative), `AI_ENABLED` kill switch, manual fallback | Phase 2 |
| **R-13** | Payroll, statutory (PF/ESI/PT/TDS) or contractor classification miscalculation ⚠️ | 3 | 4 | **12** | Open | Finance / CA `[assign]` | Integrate external payroll tool (`ADR-007`); CA firm reviews slabs & visiting-consultant TDS | Phase 2–3 |
| **R-14** | Employee PII exposure in HR tables | 2 | 3 | **6** | Open | HR / Security `[assign]` | Drop PAN/bank/Aadhaar in v1 (`ADR-007`); QR/PIN instead of biometrics; strict HR/payroll RBAC + maker-checker | Phase 1–2 |

### 9.1 Data Security & Audit Immutability

| Control | Requirement | Status |
| --- | --- | --- |
| **Encryption at Rest** | **AES-256-GCM** with random IV per record + key-version prefix (`v1:iv:tag:ct`); fail fast if key unset | **Partial** (`P0` upgrade from `aes-256-cbc`) |
| **Phone Lookup Hashing** | **HMAC-SHA256** with external `PHONE_HASH_PEPPER` | **Partial** (`P0` upgrade from SHA-256) |
| **Encryption in Transit** | **TLS 1.3** across all hops (HSTS enabled) | **Implemented** (edge) / **Partial** (verify DB TLS) |
| **Key Management** | AWS KMS / Cloud KMS annual CMK rotation & envelope keys | **Planned** (Phase 2/4) |
| **Database Encryption** | **TDE** on RDS PostgreSQL & Atlas | **Partial** (verify enabled in prod) |
| **Secrets Management** | Platform secret store (Phase 1) → **HashiCorp Vault** / Secrets Manager (Phase 4) | **Partial** |
| **Audit Immutability** | (1) Revoke `UPDATE` & `DELETE` privileges on `audit_logs` & `ai_audit_logs` from the app DB role in PostgreSQL; (2) compute **SHA-256 hash chain** (`prev_hash` + row digest) on each insert with nightly integrity check; (3) archive exported logs to **S3 Object Lock (WORM)** | **Planned** (Phase 1/2) |

### 9.2 Application Security

| Control | Requirement | Status |
| --- | --- | --- |
| **OWASP Top 10** | Deny-by-default RBAC, Joi validation, Prisma parameterization, `mongo-sanitize`, CSP | **Partial** |
| **Dependency Scanning** | **`npm audit`** + **Dependabot/Renovate** (Phase 0); **Snyk** (Phase 2+) | **Planned** |
| **Secret Scanning** | **`gitleaks`** pre-commit & CI gate blocking leaked keys | **Planned** (Phase 0) |
| **Code Review** | Mandatory peer review (≥1 approver; CODEOWNERS on auth/crypto/AI/IaC) | **Planned** (Phase 0) |
| **SAST & Container Scan** | Semgrep/ESLint security (Phase 1), **Trivy** container scan (Phase 1), **SonarQube** (Phase 4) | **Planned** |
| **DAST** | OWASP ZAP against Staging prior to major releases | **Planned** (Phase 2) |

### 9.3 Access Control, Authentication Policy & RBAC Matrix

1. **Authentication Policy (`Partial` — `P0` Phase 0):**
   - **Password Policy:** Minimum `12` characters (check against breached-password list); hashed with bcrypt (`cost=12`) or Argon2id.
   - **Failed-Attempt Lockout:** Progressive lockout (`5` failed attempts → `15-min` lock + alert event) per account and IP.
   - **Password Reset Flow:** Time-limited (`15-min`), single-use CSPRNG token hashed in DB; revokes all active sessions upon reset.
   - **Session Revocation on Role/Status Change:** Changing a user's `role`, `permissions`, or setting `is_active = false` **immediately increments `token_version` / deletes all refresh tokens**, invalidating sessions on next request.
   - **MFA:** Mandatory TOTP/WebAuthn for `superadmin`, `admin`, `doctor`, and all cloud/GitHub/Vault access (Phase 1).
   - **Break-Glass Emergency Access:** Dedicated disabled-by-default emergency account with credentials split across two officers; activation triggers mandatory `P1` alert, max `2-hour` session TTL, auto-disable, and mandatory post-incident audit review within `24 hours`.
   - **IAM & SSH:** Least-privilege AWS IAM / IRSA; **Ed25519** SSH keys only with passwords disabled (prefer SSM Session Manager, no public port 22).

2. **RBAC Role × Module Permission Matrix (source of truth for CI route-security test):**
   - **Additive Roles:** Roles are **additive** (e.g., a doctor holds both `doctor` and `employee` roles). In a small clinic team, **maker-checker** applies to payouts: the person who prepares `DRAFT` statements cannot also approve/lock them (partner/owner approves).

| Module / Action | `superadmin` | `admin` | `doctor` | `staff` | `hr_manager` | `payroll_admin` | `employee` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Admins & Role Management** | Full | Read | None | None | None | None | None |
| **System Config & Audit Logs** | Full | Read | None | None | HR audit read | Payroll audit read | None |
| **Doctors & Roster** | Full | Create / Update / Schedule | Read all; update own status/delay | Read all; view schedule | Read / Roster | Read | Own roster |
| **Patients (Directory / Intake)** | Full | Full | Read/Update assigned (`doctorScope`) | Create / Read / Update basic | None | None | None |
| **Appointments & Token Queue** | Full | Full | Read/Complete own queue | Full (book, check-in, reschedule) | None | None | None |
| **MRD & E-Prescription** | Read (audited) | None (break-glass only) | Full on assigned + Rx sign-off *(blocked if reg expired)* | None | None | None | None |
| **AI Workspace (MedGemma 2)** | Audit only | None | Draft + sign-off on assigned *(blocked if reg expired)* | None | None | None | None |
| **Clinical Templates** | Full | Full | Read / Manage own | Read | None | None | None |
| **Bot, Reminders & Feedback** | Full | Full | Read own notifications | Manage reminders / feedback | None | None | None |
| **Analytics & Exports** | Full | Full | Own metrics only | Queue summary only | HR KPIs only | Payroll summary | None |
| **HRM: Employees, Leave, Shifts, Docs** | Read (audited) | None | Own self-service | Own self-service | Full | Read (active list) | Own self-service |
| **HRM: Salary, Doctor Payouts & Payroll** | Audit logs only | **None** | Own payout statements | None | None | **Full (MFA + audited)** | Own payslips only |

### 9.4 Compliance (India-First: Regulatory Matrix, CDSCO & Certifications)

> [!WARNING]
> **Legal Review Notice:** Items marked **⚠️** require formal confirmation from an Indian healthcare and data-protection lawyer before onboarding real patient data.

#### A. Primary Open Regulatory Item — CDSCO Medical Device Software (⚠️)

On **21 July 2026**, CDSCO issued its final **Guidance on Medical Device Software** under the **Medical Devices Rules, 2017**, applying a **function-based test**:
- **Likely outside rules:** Registers, token queues, scheduling, billing, reminders, and plain MRD.
- **Lower risk (intended-use dependent):** Drafting notes and chart summarization for clinician review — **never market with words like *"diagnose"* or *"recommend treatment"***.
- **Likely Medical Device Software:** Diagnosis suggestions, autonomous drug-interaction decisions, and MedGemma imaging analysis — requires licensing, QMS (**ISO 13485**), software lifecycle (**IEC 62304**), risk management (**ISO 14971**), clinical evidence (including validation in representative Indian populations), ABDM-compliant exchange, and post-market surveillance.
- **Strategy:** Launch AI strictly as **documentation assistance only**, obtain a written regulatory opinion, and gate decision-support / imaging features behind regulatory clearance.

#### B. Regulatory Applicability Matrix

| Rule / Standard | What It Means for Sanjeevani | Effective / Deadline | Owner | Status |
| --- | --- | --- | --- | --- |
| **DPDP Act 2023 & DPDP Rules 2025** | Privacy notice, consent, purpose limitation, security safeguards, breach reporting, children's verifiable parental consent, and grievance handling (`≤90 days`). Rules 1, 2, 17–21 took effect on notification; Rule 4 (consent managers) after 1 year; remaining rules (incl. Rules 3 & 5–16) after 18 months. | Build now; enforceable **13 May 2027** | Legal / CTO `[assign]` | **Planned** |
| **IT Act 2000 (s.43A) & SPDI Rules 2011** | Health data is *"sensitive personal data"* requiring reasonable security practices and consent until SPDI transition (`s.44(2)`) completes. | **In force today** (replaced by DPDP May 2027) | Backend Lead `[assign]` | **Partial** |
| **CERT-In Directions (April 2022) ⚠️** | Report covered cyber incidents within **6 hours**, retain logs for **180 days inside India**, and sync server clocks to **NTP**. | **In force** | Ops / Security `[assign]` | **Planned** |
| **Clinical Establishments / State Nursing-Home Acts ⚠️** | Applies to clinics using Sanjeevani (not directly to SaaS), e.g., Maharashtra regime; records and receipts should support clinic registration. | **Per clinic** | Product `[assign]` | **Partial** |
| **NMC / Indian Medical Council Regulations** | Valid prescription content (doctor's name, reg no., signature, generic names preferred), record maintenance, confidentiality. | **In force** | Product / Clinical `[assign]` | **Partial** |
| **Telemedicine Practice Guidelines 2020** | Required only if video/chat teleconsultations are offered: consent, record keeping, and limits on remotely prescribed drugs. | If teleconsult added | Product `[assign]` | **N/A** |
| **MoHFW EHR Standards 2016** | Recommended coding standards (`ICD-10`, `SNOMED CT`, `LOINC`) for structured medical records. | Guidance | Clinical Lead `[assign]` | **Partial** (`ICD-10` supported) |
| **WhatsApp Business Policy & TRAI DLT Rules** | Explicit opt-in, Meta-approved templates, `STOP` opt-out handler. If SMS is added, **TRAI DLT** registration of sender IDs and templates is mandatory. | **In force** | Backend Lead `[assign]` | **Partial** |

#### C. Data Fiduciary vs. Processor & Grievance Handling

1. **Contractual Roles:** The **clinic / hospital** is typically the **Data Fiduciary**; **Sanjeevani** acts as the **Data Processor** under a signed **Data Processing Addendum (DPA)**. Execute downstream DPAs with all sub-processors handling patient data (cloud hosting, WATI, SMS provider — note `n8n` was removed in `v3.1`).
2. **Grievance Officer & SLA:** Designate a Grievance Officer published on the privacy notice with a tracked process completing grievance responses within **`≤ 90 days`** per DPDP Rules 2025.
3. **Children's Data (Under-18 Verifiable Parental Consent):** Intakes with `age < 18` **must** capture verifiable parental/guardian consent (`guardian_name`, `guardian_relation`, OTP/attestation) in `consent_logs` (PostgreSQL day one). Confirm applicable healthcare exemptions with counsel ⚠️.
4. **AI Consent Purpose:** AI drafting requires its own explicit **`ai_drafting`** purpose inside `consent_logs`.
5. **Medical & Financial Record Retention *(pending legal review)*:** Adult outpatient records **3-year** statutory baseline / **7 years** proposed internal standard; minor records until **age 21** or **7 years** post-last visit (whichever is later); financial & audit logs **7 years**. Upon valid erasure request, suppress marketing/WhatsApp consent and anonymize non-essential identifiers while preserving charts under statutory retention / Legal Hold.
6. **Employee Personal Data Under DPDP (`Planned` — Phase 1–2):**
   - **Legal Basis (⚠️ Confirm with Counsel / CA):** Employment and payroll processing may rely on DPDP's **legitimate use for employment** rather than consent—**do not build consent toggles for payroll**. Privacy notices, security safeguards, and breach duties still apply in full.
   - **Data Minimization (`ADR-007`):** Because payroll runs externally, **do not store PAN, bank account numbers, or Aadhaar** in Sanjeevani v1. Revisit encryption & restricted storage only if an in-house payout/banking integration explicitly requires them.
   - **Biometrics Restricted:** Prefer **QR, PIN, clinic-IP, or mobile check-in**; do **not** deploy fingerprint/face biometrics without written privacy counsel approval.
   - **Contractor Classification (⚠️ CA Review):** Visiting consultants are often independent contractors with distinct TDS/payout rules—confirm classification with the CA firm prior to payouts.
   - **Salary Access & Audit:** Restrict payout data strictly to `payroll_admin` (plus doctor self-view); log every payout view/edit and every attendance correction with approver ID.

#### D. Certifications & Approvals Matrix

| Certification / Approval | Needed? | Notes | Status |
| --- | --- | --- | --- |
| **ABDM Integration (NHA Sandbox M1/M2/M3)** | Yes, for ABHA & exchange | Planned Phase 3; CDSCO expects ABDM-compliant exchange for facility diagnostic CDS software. Verify current NHA onboarding process. | **Planned** (Phase 3) |
| **ISO/IEC 27001 (Information Security)** | Strongly recommended | Commonly required in hospital procurement; maps directly to Phases 0–2 controls (start within 12 months). | **Planned** |
| **ISO/IEC 27701 (Privacy)** | Optional | Useful structured evidence for DPDP readiness. | **Planned** |
| **SOC 2 Type II** | Optional (enterprise/intl.) | Positioned appropriately in Phase 4. | **Planned** (Phase 4) |
| **Independent VAPT (Penetration Test)** | **Yes (before real PHI)** | Run after Phase 0 and prior to first paying clinic; repeat annually and after major changes. | **Planned** (Phase 1) |
| **CERT-In Empanelled Auditor ⚠️** | Customer-dependent | Required by some government/public hospitals. | **N/A** (until gov. tender) |
| **CDSCO Licence (MDR 2017)** | Only if SaMD applies | Triggers ISO 13485, IEC 62304, ISO 14971, usability, cybersecurity, and clinical validation documentation. | **Planned** (pending opinion) |
| **WhatsApp Business Verification** | **Yes** | Meta business verification + template approvals required for production reminders. | **Partial** |
| **HIPAA** | **N/A** (India-only) | Applicable only if serving US patients. | **N/A** |
| **PCI-DSS** | **N/A** (no card billing) | Delegate to hosted Level 1 gateway (e.g., Razorpay) if online billing is added later. | **N/A** |

#### E. Ordered Compliance Action Sequence

1. **Now (Phase 0):** Fix security blockers (`R-01`–`R-06`), publish privacy notice & consent flow, add unified **CERT-In + DPDP incident runbook**.
2. **Before First Paying Clinic:** Complete **independent VAPT**, sign sub-processor **DPAs** (hosting, WATI, SMS), execute clinic **Data Processing Addendum** (Fiduciary vs. Processor), and verify WhatsApp Business template approval.
3. **Before 13 May 2027:** Finish DPDP readiness checklist (notices, consent records, under-18 parental consent, retention/deletion, **Grievance Officer + 90-day SLA**, breach reporting).
4. **Before Any Diagnosis / Treatment AI:** Obtain written **CDSCO regulatory opinion**; initiate ISO 13485 / IEC 62304 if classified as Medical Device Software.
5. **Within 12 Months:** Initiate **ISO/IEC 27001** readiness and complete **ABDM NHA sandbox (M1/M2/M3)** if ABHA exchange is on the near-term roadmap.

---

## 10. Deployment Architecture, Roadmap & Operations

### 10.1 Phased Delivery Roadmap & Cost Estimates

*(Indicative monthly infra/SaaS estimates in USD. Actual pricing depends on region, traffic, and GPU commitment.)*

| Phase | Scope (Core + HRM) | Exit Criteria | Owner | Effort | Est. Cost / Mo |
| --- | --- | --- | --- | --- | --- |
| **Phase 0: Security Blockers** | Fix R-01–R-06 (RBAC + matrix test, `15–30m` JWT + same-site domain/CSRF, AES-256-GCM fail-fast, HMAC phone pepper, rate limits + Turnstile, webhook HMAC + idempotency), `gitleaks`, Dependabot, Node 22 `engines`, remove `chmod` postinstall *(HRM deferred until after Phase 0 & first production go-live)* | Zero P0 blockers; `≥90%` auth/crypto/token test coverage | Backend Lead `[assign]` | 2–3 wks | **`$0` incremental** |
| **Phase 1: Production MVP** | Managed PaaS API + Postgres (`consent_logs`, `token_counters`, `ai_audit_logs`, `attachment_metadata` day one), Vercel `/api` rewrite, private S3/R2, `worker.js` + lease lock, DPDP minor consent + `STOP` + Grievance Officer (`≤90d` SLA), Sentry + uptime + Trivy + Rx validity + **180d India logs + NTP** + **verified backup restore**. **HRM (post go-live):** Employee master, credentials (`expires_on` derived status, flagged Rx block) | **Independent VAPT passed**; sub-processor DPAs signed; ISO 27001 kicked off; restore drill documented; 50x token & 5 Playwright E2E tests green | Full-Stack + Ops `[assign]` | 3–4 wks *(+2 wks HRM S1)* | **`$80 – $190 / mo`** *(excl. one-time VAPT)* |
| **Phase 2: Postgres Cut-Over & MedGemma 2** | Repository/DI refactor, **Mongo → Postgres cut-over (Q2 2027, zero dual writes; read-only archive + decommission Q3 2027)**, `male/female/other/unknown` enum, Redis + BullMQ/DLQ, `/api/v1`, Snyk + ZAP, **self-hosted MedGemma 2** (documentation-only launch pending CDSCO opinion). **HRM (after cut-over):** Leave-to-OPD outbox, session-based QR/PIN attendance, roster, auditable doctor payouts (`PER_VISIT`/`FIXED`) & payroll CSV | Zero dual-store writes; written CDSCO opinion on file; AI eval & kill-switch passed; `p95 < 250ms` CRUD | Backend + AI Lead `[assign]` | 6–8 wks | **`$250 – $500` core + GPU: `$350 – $1,400+/mo`*** |
| **Phase 3: Multi-Clinic Scale & ABDM (Optional SaaS Track)** | Optional multi-tenant Postgres RLS `tenant_id`, read replica, **ABDM NHA Sandbox (M1/M2/M3)** FHIR exchange, DPDP audit ahead of **13 May 2027**. **HRM:** Document vault & self-service | **ABDM sandbox milestones passed**; MongoDB decommissioned (Q3 2027) | Tech Lead `[assign]` | 6–8 wks | **`$800 – $2,200 / mo`** *(incl. GPU)* |
| **Phase 4: Enterprise & SOC 2** | EKS (Kubernetes), Terraform, AWS KMS + Vault, SonarQube, Prometheus/Grafana/OTel/PagerDuty, **SOC 2 Type II**. **HRM:** Recruitment, performance, CME/training, POSH register, full payroll engine *(only if customer demand justifies it)* | Multi-AZ HA; SOC 2 Type II report issued | Platform / Security `[assign]` | 10–14 wks | **`$2,200 – $5,500+ / mo`** *(excl. audit fee)* |

*\*GPU note: A full **26B MoE MedGemma 2** deployment typically requires a 48–80 GB GPU (e.g., L40S/A100, `~$700–$1,400+/mo` on-demand, lower with reserved/spot). For cost-sensitive single-clinic pilots, use a **quantized smaller MedGemma variant** on an L4/T4 (`~$200–$450/mo`) or an **on-prem clinic GPU workstation**.*

### 10.2 Deployment Environments

1. **Development (`dev`):** Local Vite (`:3000`) + Express (`:5000`), synthetic seed data only.
2. **Staging (`staging`):** Production-parity managed services, masked/synthetic data, runs E2E, concurrency, and ZAP scans.
3. **Production (`prod`):** Real encrypted PII/PHI, separate credentials, strict IAM + MFA, automated backups, and alerting.

### 10.3 CI/CD & Supply-Chain Security Pipeline

```mermaid
flowchart LR
    PR["Pull Request"] --> SEC1["gitleaks + npm audit / Dependabot"]
    SEC1 --> TEST["Lint + Jest + Route-Auth Matrix + 50x Token Test"]
    TEST --> REV["Mandatory Peer Review (CODEOWNERS)"]
    REV --> BLD["Build Docker Image + Frontend Bundle Budget Check"]
    BLD --> TRV["Trivy Image Scan + Push by SHA Digest"]
    TRV --> STG["Staging Deploy + Forward Migration (with Tested Down/Rollback Script)"]
    STG --> E2E["Playwright E2E + Smoke + ZAP DAST"]
    E2E --> PRD["Manual Approval -> Rolling Prod Deploy (Auto-Rollback on Probe Fail)"]
```

- **Supply-Chain Controls:** `gitleaks` secret scanning, **Dependabot / Renovate** automated dependency PRs, **Trivy** container vulnerability scanning (fail on fixable Critical CVEs), immutable SHA image tags, and pinned MedGemma 2 model digests.
- **Migration Rollback:** Every Prisma migration includes a documented forward-fix/rollback plan verified on Staging before Production rollout (restore from pre-migration snapshot if destructive rollback is needed).

### 10.4 Kubernetes Deployment (Phase 4 Target)

- **Namespaces & NetworkPolicy:** `sanjeevani-staging` and `sanjeevani-prod` with default-deny policies; `medgemma-inference` isolated on a dedicated **private GPU node pool** reachable only by `sanjeevani-api`.
- **Workloads:** `sanjeevani-api` (`replicas: 3`, HPA `3–12`, PDB `minAvailable: 2`), `sanjeevani-worker` (singleton/leader-elected running cron + native queue consumers), `medgemma-inference` (GPU HPA or fixed replica + concurrency cap).
- **Hardening:** `/api/health/live` & `/api/health/ready`, `SIGTERM` graceful drain, `runAsNonRoot: true`, `readOnlyRootFilesystem: true`, dropped capabilities, Vault / External Secrets Operator memory mounts.

### 10.5 Backup & Disaster Recovery

- **Target Objectives *(Status: Planned — unverified until first restore drill passes)*:**
  - **Target RPO:** `≤ 15 minutes` (continuous WAL/PITR on managed Postgres).
  - **Target RTO:** `≤ 1 hour` (snapshot restore + DNS cutover).
- **Verification Gate:** Execute and document a timed sandbox restore drill (row counts, checksums, app boot, login) before citing RPO/RTO externally.
- **Retention & Immutability:** Daily KMS-encrypted snapshots + cross-region copy in S3 Object Lock (WORM) + 7-year Glacier archive for financial/audit logs.

### 10.6 Monitoring & Alerting

- **Phase 1 (`Planned` — Lean):** **Sentry** (PII-scrubbed errors) + **Better Stack / UptimeRobot** (1-min probes on `/`, `/register-form`, `/api/system/health`) + Slack/email alerts.
- **Phase 4 (`Planned` — Full):** **Prometheus + Grafana** (`p95 > 500ms` warn, `5xx > 1%` page, queue backlog `> 200`, GPU VRAM/queue depth), **OpenTelemetry** tracing, SIEM failed-login alerts (`> 10/min/IP`), and **PagerDuty / Opsgenie**.

### 10.7 Operational Runbooks

1. **System / Internet Downtime Procedure (Paper Tokens):**
   - Keep pre-numbered physical OPD token pads, blank prescription pads (with doctor reg no.), and an offline daily schedule printout generated at morning opening.
   - During outage, record patient name, mobile, token #, vitals, and Rx on paper; display notice at front desk.
   - Once service resumes, reconcile entries into `/appointments` and `/clinical-entry` marked `source: 'downtime_reconciliation'` within **24 hours**, verifying no duplicate tokens or skipped follow-ups.
2. **Unified Security Incident & Breach Runbook (CERT-In + DPDP):**
   - **Detect & Contain (`≤ 1h`):** Revoke compromised JWT/refresh tokens (`token_version++`), toggle `AI_ENABLED=false` if AI-related, block offending IPs/webhooks, preserve **NTP-synced immutable logs** (retained **180 days inside India**).
   - **CERT-In Notification (`≤ 6 hours` — ⚠️ confirm applicability with counsel):** File mandatory cyber-incident report with **CERT-In** for covered incidents per the April 2022 Directions.
   - **DPDP Board & Affected Principals Notification (⚠️ confirm exact Rules wording with counsel):** Send **initial intimation to the Data Protection Board of India without delay**, followed by a detailed follow-up report *(secondary guidance cites **72 hours**)*.
   - **Data Fiduciary (Clinic) Notice (`24–48h` contractual):** Notify impacted clinics under the Data Processing Addendum.
   - **Recover & Close (`≤ 30d`):** Rotate keys/secrets, patch root cause, publish blameless post-incident review and Risk Register updates.
3. **Data Subject Request (DSR) & Grievance Process:**
   - Verify requester identity (and verifiable parental/guardian authority for minors).
   - Log request in DSR/grievance tracker; complete **DPDP grievance responses within `≤ 90 days`**.
   - Fulfill access exports, rectifications, or consent withdrawal + anonymization (subject to statutory retention / Legal Hold) and record completion in `audit_logs`.

---

## 11. Architecture Decision Records (ADRs)

| ADR | Decision | Context & Rationale | Consequence / Revisit Trigger |
| --- | --- | --- | --- |
| **ADR-001** | **PostgreSQL System of Record; New Tables Day One; Cut-Over Phase 2** | Eliminates dual-store drift and avoids building `token_counters`, `consent_logs`, `ai_audit_logs`, and `attachment_metadata` twice. | Freeze MongoDB immediately; execute cut-over in Phase 2 (Q2 2027). |
| **ADR-002** | **Express 5 on Node.js 22/24 LTS** | Node 18 is EOL. Node 22/24 LTS keeps security patches current; Express 5 provides native async error handling. | Update `engines` to `>=22.0.0`. Revisit Fastify/NestJS only if DI/throughput requires it. |
| **ADR-003** | **Vercel Hosting with Same-Site Domain or `/api` Rewrite Proxy** | Separate registrable domains cause browsers (Safari/Brave) to block third-party session cookies and break `SameSite=Strict`. | Deploy as `app.clinic.com` + `api.clinic.com` (`COOKIE_DOMAIN=.clinic.com`) or proxy `/api/*` via Vercel rewrites, plus CSRF token header. |
| **ADR-004** | **Custom Token-Driven CSS** | `src/tokens.css` + `src/sanjeevani-theme.css` enforce WCAG 2.2 AA contrast, fast bundles, and exact Sanjeevani identity. | Incrementally remove legacy `!important` overrides in `compact-theme.css` / `index.css`. |
| **ADR-005** | **Decoupled Native Worker (Code-Only Automation, No n8n)** | In-process cron causes duplicate 8 AM sends at >1 pod; external/self-hosted `n8n` adds unnecessary PHI surface, patching overhead, and untestable JSON workflows when `messageQueueService.js` + `watiService.js` already exist in Node.js. | Removed hardcoded `n8n` webhook POST from `cronJobs.js`; run `src/worker.js` in Phase 1 and upgrade to BullMQ/Redis in Phase 2. |
| **ADR-006** | **Self-Hosted MedGemma 2 vs. External LLM API** | External LLM APIs introduce recurring per-token PHI exposure, DPA negotiations, and vendor lock-in. Self-hosted **MedGemma 2** inside our private VPC keeps clinical data sovereign, enables digest pinning/auditability, and pairs naturally with a read-only `doctorScope` tool layer. | Higher fixed GPU cost (`$350–$1,400+/mo`) and MLOps burden; mitigate via quantized smaller tier for pilots, `AI_ENABLED` kill switch, and mandatory CDSCO/licence review. |
| **ADR-007** | **Integrate External Payroll vs. Build In-House Payroll Engine** | Indian statutory payroll rules (PF, ESI, state-specific Professional Tax slabs, TDS, gratuity, bonus) change frequently; owning them increases compliance and CA audit risk far faster than product differentiation. Meanwhile, **doctor payouts** tied to completed OPD appointments are clinic-specific and high-value. | Build **attendance, leave, and doctor payout statements** natively; export validated monthly payroll inputs (CSV/API) to **Zoho Payroll / greytHR / Razorpay Payroll / Keka**. Revisit an in-house engine only in Phase 4 if customer demand justifies dedicated statutory maintenance. |

---

## 12. Glossary

| Term | Definition |
| --- | --- |
| **ABDM** | Ayushman Bharat Digital Mission — India's national digital health framework for interoperable health records. |
| **ABHA** | Ayushman Bharat Health Account — 14-digit health ID under ABDM. |
| **CDSCO** | Central Drugs Standard Control Organisation — India's national medical device & pharmaceutical regulator (final Medical Device Software guidance issued 21 July 2026 under MDR 2017). |
| **CERT-In** | Indian Computer Emergency Response Team — April 2022 Directions mandate 6-hour incident reporting, 180-day in-India log retention, and NTP clock sync. |
| **CSRF** | Cross-Site Request Forgery — attack tricking an authenticated browser into issuing unintended state-changing requests. |
| **DLQ** | Dead-Letter Queue — holding queue for jobs failing after retry exhaustion. |
| **DPA** | Data Processing Agreement / Addendum — legal contract defining Data Fiduciary (clinic) and Data Processor (Sanjeevani) obligations. |
| **DPDP Act 2023 / Rules 2025** | India's Digital Personal Data Protection Act & Rules governing notices, consent (incl. minors), grievance handling (`≤90d`), and breach reporting (main operational duties effective **13 May 2027**). |
| **FHIR** | Fast Healthcare Interoperability Resources — HL7 standard (R4) for exchanging electronic health records (used by ABDM). |
| **HMAC** | Hash-based Message Authentication Code — keyed cryptographic hash used for phone lookup peppers and webhook verification. |
| **MedGemma** | Google's open-weight medical foundation model family designed for clinical text/image understanding and self-hosted deployment under Health AI Developer Foundations terms. |
| **MoE** | Mixture of Experts — neural architecture activating a subset of parameters per token (e.g., 26B total with fewer active parameters), reducing compute per token while still requiring GPU memory for total weights. |
| **MRD** | Medical Record Department — longitudinal patient clinical records, vitals, diagnoses, and prescriptions. |
| **OPD** | Outpatient Department — walk-in and scheduled clinic visits without inpatient admission. |
| **PHI / PII** | Protected Health Information / Personally Identifiable Information (name, mobile, DOB, diagnoses, prescriptions). |
| **RBAC** | Role-Based Access Control — enforcing API/UI permissions across **7 additive roles** (`superadmin`, `admin`, `doctor`, `staff`, `hr_manager`, `payroll_admin`, `employee`). |
| **RLS** | Row-Level Security — PostgreSQL database policy enforcing tenant isolation per row. |
| **RPO / RTO** | Recovery Point Objective (max data loss) / Recovery Time Objective (max downtime). |
| **SaMD** | Software as a Medical Device — software intended for medical diagnosis/treatment requiring regulatory clearance. |
| **SPDI Rules 2011** | Sensitive Personal Data or Information Rules under India's IT Act 2000 (s.43A), governing health data security until DPDP transition completes. |
| **TDE** | Transparent Data Encryption — automatic storage-layer encryption of database files and snapshots. |
| **TRAI / DLT** | Telecom Regulatory Authority of India Distributed Ledger Technology registration required for commercial SMS sender IDs and templates. |
| **VAPT** | Vulnerability Assessment and Penetration Testing — independent security assessment required before onboarding real patient data. |
| **WORM** | Write Once, Read Many — immutable storage (e.g., S3 Object Lock) preventing tampering or deletion of audit logs/backups. |

---

## Appendix A: Single-Clinic MVP HRM Specification

> **Deployment Scope:** **Internal product for our own clinics** (one deployment per clinic; confirm whether multiple own-clinic locations share one PostgreSQL instance with `clinic_id` or run separate DBs). **Multi-clinic SaaS HR settings**, ATS/recruitment, performance reviews, training/CME, self-service payslips, asset tracking, and an in-house PF/ESI/PT/TDS payroll engine are explicitly **out of scope** for v1 (`ADR-007`).  
> **Prerequisite Gate:** Begin Sprint 1 **only after Phase 0 security blockers (`R-01` RBAC)** and **first production go-live**. Schedule **Sprint 2+ (leave-to-OPD & payouts) after the Phase 2 PostgreSQL cut-over** (or execute cross-DB steps exclusively through `hr_outbox_events` — never as a single DB transaction).  
> **Timezone Standard:** All attendance dates, leave days, shift windows, and payout periods use **`@db.Date` in `Asia/Kolkata`**.

### A.1 Build-Ready PostgreSQL / Prisma Schema (Day One)

> **Cross-DB Note:** While `Admin` and `Doctor` reside in MongoDB (prior to Phase 2 cut-over), `admin_id` and `doctor_id` are **logical string references (no DB foreign key yet)** verified by a nightly reconciliation check. Foreign keys are added automatically once Phase 2 completes.

```prisma
enum EmploymentType { FULL_TIME PART_TIME VISITING_CONSULTANT CONTRACT }
enum LeaveStatus { PENDING APPROVED REJECTED CANCELLED }
enum AttendanceSource { WEB QR PIN MANUAL }
enum PayoutMode { PER_VISIT FIXED } // PERCENTAGE deferred until billing/fee ledger exists
enum PayoutStatus { DRAFT APPROVED LOCKED PAID }
enum OutboxStatus { PENDING PROCESSING COMPLETED FAILED }

model Employee {
  id                  String             @id @default(cuid())
  clinic_id           String?            // Optional if multiple own clinics share one Postgres DB
  admin_id            String?            @unique // Logical ref to Admin (FK added post Phase 2)
  doctor_id           String?            @unique // Logical ref to Doctor (FK added post Phase 2)
  full_name           String
  designation         String
  department          String             // OPD, Nursing, Front Desk, Lab, Pharmacy
  employment_type     EmploymentType
  joined_on           DateTime           @db.Date
  exited_on           DateTime?          @db.Date
  reports_to          String?
  phone_encrypted     String             // AES-256-GCM (v1:iv:tag:ct)
  phone_hmac          String             @unique // HMAC-SHA256 + external pepper
  // PAN, bank account & Aadhaar intentionally NOT stored in v1 (external payroll per ADR-007)
  is_active           Boolean            @default(true)
  created_by          String
  updated_by          String?
  created_at          DateTime           @default(now())
  updated_at          DateTime           @updatedAt

  credentials         Credential[]
  leave_balances      LeaveBalance[]
  leave_requests      LeaveRequest[]
  attendance          AttendanceRecord[]
  shift_assignments   ShiftAssignment[]
  documents           EmployeeDocument[]

  @@map("employees")
}

model Credential {
  id               String    @id @default(cuid())
  employee_id      String
  type             String    // NMC, STATE_MEDICAL_COUNCIL, NURSING_COUNCIL, PHARMACIST, BLS
  number_encrypted String    // AES-256-GCM
  issued_on        DateTime? @db.Date
  expires_on       DateTime? @db.Date
  file_key         String?   // Private S3/R2 object key
  // Status (ACTIVE / EXPIRING_SOON / EXPIRED) is DERIVED dynamically from expires_on — never stored
  created_by       String
  updated_by       String?
  created_at       DateTime  @default(now())
  updated_at       DateTime  @updatedAt

  employee         Employee  @relation(fields: [employee_id], references: [id])

  @@index([employee_id, type])
  @@index([expires_on])
  @@map("credentials")
}

model LeaveType {
  id            String         @id @default(cuid())
  code          String         @unique // CASUAL, SICK, EARNED, COMP_OFF
  name          String
  yearly_quota  Decimal        @db.Decimal(5, 2)
  carry_forward Decimal        @default(0) @db.Decimal(5, 2)

  balances      LeaveBalance[]
  requests      LeaveRequest[]

  @@map("leave_types")
}

model LeaveBalance {
  id            String    @id @default(cuid())
  employee_id   String
  leave_type_id String
  year          Int
  allocated     Decimal   @db.Decimal(5, 2)
  used          Decimal   @default(0) @db.Decimal(5, 2) // Checked >=0 & <=allocated under SELECT FOR UPDATE

  employee      Employee  @relation(fields: [employee_id], references: [id])
  leave_type    LeaveType @relation(fields: [leave_type_id], references: [id])

  @@unique([employee_id, leave_type_id, year])
  @@map("leave_balances")
}

model LeaveRequest {
  id            String      @id @default(cuid())
  employee_id   String
  leave_type_id String
  from          DateTime    @db.Date
  to            DateTime    @db.Date
  day_count     Decimal     @db.Decimal(5, 2) // Excludes Holiday rows (supports 0.5 half_day)
  half_day      Boolean     @default(false)
  status        LeaveStatus @default(PENDING)
  approved_by   String?
  cancelled_by  String?
  reason        String?
  created_by    String
  created_at    DateTime    @default(now())
  updated_at    DateTime    @updatedAt

  employee      Employee    @relation(fields: [employee_id], references: [id])
  leave_type    LeaveType   @relation(fields: [leave_type_id], references: [id])

  @@index([employee_id, from, to])
  @@map("leave_requests")
}

model Holiday {
  id   String   @id @default(cuid())
  date DateTime @unique @db.Date
  name String

  @@map("holidays")
}

model AttendanceRecord {
  id                  String           @id @default(cuid())
  employee_id         String
  shift_assignment_id String?          // Enables split shifts (AM+PM) & midnight-crossing night shifts
  work_date           DateTime         @db.Date // Logical shift start date in Asia/Kolkata
  session_seq         Int              @default(1)
  check_in            DateTime?
  check_out           DateTime?
  source              AttendanceSource
  edited_by           String?          // Required on manual corrections (audited)
  edit_reason         String?
  created_by          String
  created_at          DateTime         @default(now())
  updated_at          DateTime         @updatedAt

  employee            Employee         @relation(fields: [employee_id], references: [id])

  @@unique([employee_id, work_date, session_seq])
  @@map("attendance_records")
}

model Shift {
  id          String            @id @default(cuid())
  name        String            @unique // MORNING, EVENING, NIGHT
  start_time  String            // HH:mm (Asia/Kolkata)
  end_time    String            // HH:mm (Asia/Kolkata)
  assignments ShiftAssignment[]

  @@map("shifts")
}

model ShiftAssignment {
  id          String   @id @default(cuid())
  employee_id String
  shift_id    String
  date        DateTime @db.Date
  room_label  String?  // Drives /queue & /clinic-display counters
  created_by  String

  employee    Employee @relation(fields: [employee_id], references: [id])
  shift       Shift    @relation(fields: [shift_id], references: [id])

  @@unique([employee_id, date, shift_id])
  @@map("shift_assignments")
}

model PayoutRule {
  id             String     @id @default(cuid())
  doctor_id      String     // Logical ref until Phase 2 FK
  mode           PayoutMode // PER_VISIT | FIXED (PERCENTAGE deferred until billing exists)
  rate           Decimal    @db.Decimal(12, 2) // INR; never Float
  effective_from DateTime   @db.Date
  effective_to   DateTime?  @db.Date // Enforce non-overlapping range via Postgres EXCLUDE constraint
  created_by     String
  created_at     DateTime   @default(now())

  @@index([doctor_id, effective_from])
  @@map("payout_rules")
}

model PayoutStatement {
  id             String           @id @default(cuid())
  doctor_id      String
  payout_rule_id String
  rate_applied   Decimal          @db.Decimal(12, 2)
  period         String           // YYYY-MM (Asia/Kolkata)
  visit_count    Int              @default(0)
  gross          Decimal          @default(0) @db.Decimal(12, 2)
  deductions     Decimal          @default(0) @db.Decimal(12, 2) // Confirm TDS/treatment with CA firm
  net_payable    Decimal          @default(0) @db.Decimal(12, 2)
  status         PayoutStatus     @default(DRAFT)
  prepared_by    String           // Maker
  approved_by    String?          // Checker (must differ from prepared_by)
  locked_at      DateTime?        // Immutable snapshot once approved
  created_at     DateTime         @default(now())

  line_items     PayoutLineItem[]

  @@unique([doctor_id, period])
  @@map("payout_statements")
}

model PayoutLineItem {
  id             String          @id @default(cuid())
  statement_id   String
  appointment_id String          // Exact appointment counted (audit trail)
  counted_reason String          // e.g. COMPLETED_VISIT | EXCLUDED_CANCELLED | EXCLUDED_NO_SHOW | EXCLUDED_FREE_FOLLOWUP
  amount         Decimal         @db.Decimal(12, 2)

  statement      PayoutStatement @relation(fields: [statement_id], references: [id])

  @@unique([statement_id, appointment_id])
  @@map("payout_line_items")
}

model HrOutboxEvent {
  id              String       @id @default(cuid())
  event_type      String       // LEAVE_APPROVED | LEAVE_CANCELLED | EMPLOYEE_EXITED
  idempotency_key String       @unique
  payload         Json
  status          OutboxStatus @default(PENDING)
  attempts        Int          @default(0)
  last_error      String?
  locked_until    DateTime?
  created_at      DateTime     @default(now())
  processed_at    DateTime?

  @@index([status, created_at])
  @@map("hr_outbox_events")
}

model EmployeeDocument {
  id          String   @id @default(cuid())
  employee_id String
  type        String   // APPOINTMENT_LETTER, ID_COPY, QUALIFICATION
  object_key  String   // Private S3/R2 key (never Base64)
  sha256      String
  uploaded_by String
  created_at  DateTime @default(now())

  employee    Employee @relation(fields: [employee_id], references: [id])

  @@index([employee_id, type])
  @@map("employee_documents")
}
```

### A.2 `/api/v1/hr/*` Endpoint Specification (MVP)

*(Roles are additive — e.g., a doctor also holds `employee`.)*

| Method & Endpoint | Allowed Roles | Purpose |
| --- | --- | --- |
| `GET / POST /api/v1/hr/employees` | `hr_manager` (write), `superadmin` (read) | List/create staff records |
| `PATCH /api/v1/hr/employees/:id` | `hr_manager` | Update profile; exit emits `EMPLOYEE_EXITED` outbox event disabling login & incrementing `token_version` |
| `GET /api/v1/hr/credentials/expiring?days=60` | `hr_manager`, `superadmin` | Dynamic query against `expires_on` (`60 / 30 / 7`-day alerts) |
| `POST /api/v1/hr/leave-requests` | `employee` (self), `hr_manager` | Submit leave request (checks overlaps + excludes `holidays`) |
| `PATCH /api/v1/hr/leave-requests/:id/approve` | `hr_manager` | Locks balance row (`FOR UPDATE`), deducts days, emits `LEAVE_APPROVED` to `hr_outbox_events` |
| `PATCH /api/v1/hr/leave-requests/:id/cancel` | `hr_manager`, `employee` (self if pending) | Restores balance, emits `LEAVE_CANCELLED` to reopen slots |
| `PATCH /api/v1/hr/leave-requests/:id/reject` | `hr_manager` | Reject leave request with reason |
| `GET /api/v1/hr/leave-balances/:employeeId` | `hr_manager`, `employee` (self) | View remaining leave quota |
| `POST /api/v1/hr/attendance/check-in` | `employee` (self) | QR / PIN / app check-in (`session_seq`, no biometrics) |
| `POST /api/v1/hr/attendance/check-out` | `employee` (self) | Check-out timestamp |
| `PATCH /api/v1/hr/attendance/:id` | `hr_manager` | Manual correction (`edit_reason` required, audited) |
| `GET / PUT /api/v1/hr/roster?week=` | `hr_manager` (write), `employee` (own read) | Manage weekly shifts |
| `POST /api/v1/hr/payouts/run?period=` | `payroll_admin` (maker, MFA + audited) | Generate `DRAFT` statement + `PayoutLineItem` rows (excludes cancelled/no-show/free follow-ups) |
| `GET /api/v1/hr/payouts/:id` | `payroll_admin`, `doctor` (own) | View statement snapshot & line items |
| `POST /api/v1/hr/payouts/:id/approve` | `payroll_admin` (checker ≠ `prepared_by`, MFA) | Approve & set `locked_at` snapshot (immutable) |
| `GET /api/v1/hr/exports/payroll-input?month=` | `payroll_admin` (MFA + audited) | Export monthly CSV for CA/payroll tool |

### A.3 Core Operational Workflows (Outbox-Safe — No Cross-DB Transactions)

1. **Leave Approved / Cancelled → Outbox Sequence:**
   - **Step 1 (Postgres tx):** `SELECT ... FOR UPDATE` on `leave_balances`, reject negative balance, reject overlapping `APPROVED` leaves, compute `day_count` excluding `holidays`, set `status = 'APPROVED'`, insert idempotent **`LEAVE_APPROVED`** row in `hr_outbox_events`.
   - **Step 2 (Worker, retryable & idempotent):** Worker claims outbox row, closes `DoctorAvailability` slots (in Postgres post Phase 2, or Mongo prior to cut-over), flags affected `BOOKED`/`CONFIRMED` appointments, updates `/clinic-display`, and enqueues WhatsApp reschedule messages **only for patients with active `whatsapp_reminders` consent**. Cancellation reverses via `LEAVE_CANCELLED`.
2. **Credential Expired → Safe Rollout Guard:**
   - **Rollout order:** Backfill every existing doctor's `Employee` + `NMC`/`STATE_MEDICAL_COUNCIL` credential row first; ship behind `CREDENTIAL_ENFORCE_ENABLED=false` in warning mode, then flip to `true`.
   - **Runtime check:** Evaluate `expires_on > CURRENT_DATE` (in `Asia/Kolkata`) directly — **never trust a stored status column**. Failure mode is **fail closed** (`403 CREDENTIAL_EXPIRED`), with an **audited emergency admin override** for active patient care.
   - Invoked by both `POST /api/v1/mrd/finalize` and `POST /api/v1/ai/drafts/:id/confirm`.
3. **Employee Exits → Immediate Access Revocation:**
   - Setting `exited_on` emits `EMPLOYEE_EXITED`, disables login, revokes refresh tokens, and increments `token_version`.
4. **Auditable Doctor Payouts (Post Phase 2 Cut-Over):**
   - Aggregates `COMPLETED` visits only (explicitly excluding `CANCELLED`, `NO_SHOW`, and free follow-ups) against non-overlapping `payout_rules` (`PER_VISIT` or `FIXED` in `Decimal(12,2)`). Writes immutable `PayoutLineItem` rows; maker-checker approval sets `locked_at`.

### A.4 Single-Clinic Build Order (Post Phase 0 + First Production Go-Live)

| Sprint | Deliverable |
| --- | --- |
| **Sprint 1** | Employee master (no PAN/bank/Aadhaar), credentials (`expires_on` derived alerts), backfill + flagged `assertValidDoctorCredential()` |
| **Sprint 2** | *(Post Phase 2 cut-over)* Leave types/balances/holidays + `hr_outbox_events` → OPD slot blocking & consent-checked WhatsApp reschedule |
| **Sprint 3** | Session-based QR/PIN attendance (`Asia/Kolkata`, `@db.Date`) + audited corrections + weekly shift roster |
| **Sprint 4** | Auditable `Decimal(12,2)` doctor payouts (`PER_VISIT`/`FIXED`, maker-checker, line items) + payroll-input CSV export |
| **Later** | Document vault (S3/R2 pre-signed URLs) and employee self-service portal |

---

## Appendix B: End-to-End Feature Flows (F-01–F-38), Sequence Diagrams & Error Codes

> **Conventions:** `→` marks a system step, **bold** marks a rule enforced on the server, and every state-changing step writes an audit event.

### Part A: Core Platform Flows

#### F-01 Login and Session
**Actor:** any staff user · **Trigger:** opens `/login`
1. User submits username and password (rate-limited, Turnstile after 3 failures).
2. → Server checks the lockout counter. If locked, return `RATE_LIMITED`.
3. → Verify password hash. On failure, increment the counter, audit the attempt, and show a generic error.
4. → If MFA is enabled for the role, prompt for TOTP or WebAuthn.
5. → Issue a 15–30 minute access token in an `HttpOnly; Secure` cookie, a hashed rotating refresh token, and a CSRF token.
6. → Redirect by role (doctor to queue, staff to appointments, admin to dashboard).
7. **Refresh:** the client calls `/auth/refresh` before expiry. The server rotates the token. If an old refresh token is reused, revoke the whole family and force login.
8. **Logout / role change / deactivation:** delete refresh tokens and increment `token_version`, so access tokens die on the next request.
**Errors:** expired token returns `TOKEN_EXPIRED` and the client attempts one silent refresh, then goes to login.

#### F-02 Password Reset
1. User requests a reset by username or email → generic "if the account exists" message.
2. → Create a single-use random token, store only its hash, 15-minute expiry, send by email.
3. User opens the link and sets a new password (12+ characters, breached-password check).
4. → Consume the token, revoke all sessions, audit, send a "password changed" notice.

#### F-03 Patient Registration (Front Desk)
**Actor:** staff · **Trigger:** New Patient (or `⌘K` search found nothing)
1. Staff enters name, sex, DOB, mobile, optional guardian details.
2. → Validate with Joi. Compute `phone_hmac` and search for duplicates (same HMAC plus name and DOB).
3. If a possible duplicate exists, show the match and let staff open it, or confirm "different person".
4. If age is under 18, **guardian name, relation and verification are required**.
5. → Show the privacy notice and capture consent per purpose (`care_delivery`, `whatsapp_reminders`, `ai_drafting`), each stored as a `consent_logs` row.
6. → Encrypt the phone with AES-256-GCM, save the patient, generate `patient_id`, audit.
7. Offer "Book appointment now" (goes to F-05).

#### F-04 Patient Self-Registration (`/register-form`)
1. Patient opens the public link → Turnstile check → rate limit per IP.
2. Patient fills the same fields and ticks the consent boxes after reading the notice.
3. → Same validation and duplicate logic as F-03. A duplicate shows only "we'll contact you", with **no patient data revealed**.
4. → Create a patient with `source=form`, and send a WhatsApp confirmation only if WhatsApp consent was given.
5. Show a confirmation page with the clinic contact. No PHI appears in the URL.

#### F-05 Appointment Booking
**Actors:** staff, patient (online), WhatsApp bot · **Trigger:** book action
1. Select patient, doctor, date, and pool (`ONLINE` or `WALK_IN`).
2. → Check: doctor available on that date (schedule, date overrides, approved leave), pool cap not reached.
3. → In one transaction, increment `token_counters` for `(doctor, date, pool)` and insert the appointment with that token number. A unique constraint guards against duplicates.
4. → If the cap is hit, return `POOL_FULL` and offer another date or pool.
5. → Enqueue a confirmation message (consent checked).
6. → Schedule 24-hour and 2-hour reminders.
7. Show token, estimated time, and a printable slip.
**Rules:** one active appointment per patient, doctor and date unless staff overrides with a reason. Booking on leave days is blocked.

#### F-06 Reschedule and Cancel
1. Staff or patient selects the appointment → choose new date or cancel, with reason.
2. → Validate the new date (same checks as F-05). For a reschedule, cancel the old token and issue a new one in one transaction.
3. → Release the slot, mark old reminders cancelled, enqueue a notice.
4. → Audit. A cancelled token number is **not reused** that day.

#### F-07 Check-In and Live Queue
1. Patient arrives → staff scans or searches → **Check-in**.
2. → Status becomes `CHECKED_IN` with a timestamp, and the queue updates.
3. Doctor sees the ordered queue (token order, with walk-in and online interleaving rules).
4. Doctor selects **Call next** → status `IN_CONSULTATION`; the waiting-room display shows the token.
5. After consultation → `COMPLETED` (or `NO_SHOW` after a configurable grace period, set by staff).
6. → Wait-time estimate = remaining tokens × average consult duration from `DoctorTokenConfig`.

#### F-08 Public Clinic Display (`/clinic-display`)
1. A TV browser opens the page (no login, read-only).
2. → Polls a minimal endpoint every 10–15 s.
3. → Returns only token numbers, status, and doctor name. **No patient names or phone numbers.**
4. On network loss, the display shows "reconnecting" rather than stale tokens.

#### F-09 Consultation and E-Prescription (`/clinical-entry`)
**Actor:** doctor · **Trigger:** opens a patient from the queue
1. → Load history (vitals, allergies, current meds), scoped by `doctorScope`.
2. Wizard steps: **Vitals → Complaints → Diagnosis (ICD-10) → Prescription → Investigations and advice → Review**.
3. Rx builder uses autocomplete from the clinical catalog. A 1-click template can pre-fill.
4. → Check allergies against the entered drugs and show warnings (clinician decides).
5. Doctor attaches files (F-15) if needed.
6. **Finalize:** → `assertValidDoctorCredential()` (F-26). If valid, write the MRD entry, link to the appointment, and mark the appointment `COMPLETED`.
7. Print or share the Rx with clinic name, doctor name and registration number, signature, patient details, drug details (see Section 3.3 checklist).
8. **Edit after finalization:** create an addendum with a reason. Never overwrite. All versions are kept and audited.

#### F-10 AI Drafting (MedGemma 2, Documentation Assistance)
**Actor:** doctor · **Trigger:** clicks an AI quick action or types in the composer
1. → Check `AI_ENABLED`, patient `ai_drafting` consent, and credential validity.
2. → Tool layer fetches only de-identified fields the doctor is authorised to see.
3. → Build the prompt with patient-supplied text wrapped as data. Send to the private inference service.
4. → Validate the response against the JSON schema. Reject anything outside scope.
5. → Store as `AI_DRAFT` in `ai_audit_logs` (model version, prompt template version, tool calls, latency).
6. Doctor sees the draft with the review disclaimer, edits it, and clicks **Confirm**.
7. → API requires `confirmed: true`, `diff_reviewed: true`, records clinician ID and timestamp, then promotes to the MRD.
8. **Failure:** timeout or kill switch returns `503` (`AI_UNAVAILABLE` / `AI_BUSY`) and the UI shows "continue manually". Core workflows are unaffected.

#### F-11 Doctor Roster, Status and Delay
1. Doctor or staff changes status (`PRESENT`, `LATE`, `ABSENT`, `ON_LEAVE`) or sets "delayed by N minutes".
2. → Update the roster KPIs.
3. → For a delay, find affected appointments for today, build messages with the new ETA, and enqueue them (consent checked, rate-limited).
4. → Update `/clinic-display`.
5. Weekly schedule and date overrides edited by admin → audited → affect future booking only. Existing bookings in a closed window are flagged for reschedule (F-06).

#### F-12 WhatsApp Reminders and Queue
**Actor:** worker
1. 8:00 AM job (single worker) selects tomorrow's appointments. 2-hour job selects today's.
2. → For each, check consent, opt-out and duplicates, and write a queue row `PENDING`.
3. → Worker claims rows with a lease (`PROCESSING`, 60 s), sends via WATI, and records the provider `message_id`.
4. **Success:** `SENT`, then `DELIVERED` or `READ` via webhook. **Failure:** retry with backoff (up to 5 tries), then `FAILED` and a staff notification.
5. **Webhooks:** verify HMAC and timestamp, dedupe by `message_id`, then update status.
6. Messages contain only name, date, time, token and clinic contact.

#### F-13 WhatsApp Bot (Inbound)
1. Patient sends a message → webhook verified.
2. → Match phone via HMAC lookup. Unknown numbers get the "unregistered inquiry" flow (clinic info, link to `/register-form`).
3. → Known patients can ask for today's token status, reschedule, or cancel. Each action reuses F-05/F-06.
4. **`STOP`:** → write a `WITHDRAWN` consent row, suppress non-emergency messages, confirm once.
5. Unrecognised text or a complaint creates an escalation (F-18) for staff.

#### F-14 Feedback
1. After a completed visit, a feedback link is sent (consent checked) with a signed single-use token.
2. Patient rates and comments on `/feedback-form` (Turnstile, rate limit).
3. → Store the rating linked to the appointment. Ratings under a threshold create a notification for the admin.
4. Admin sees aggregated reports. Doctors see their own.

#### F-15 Attachments (S3/R2)
1. Client requests an upload URL, sending file name, type and size.
2. → Validate allowed MIME types and size, create `attachment_metadata` in `PENDING`, return a pre-signed PUT valid for 5 minutes.
3. Client uploads directly. → Client confirms → server verifies size and hash and sets `ACTIVE`.
4. **View:** → check access to that patient, return a short-lived pre-signed GET, audit the view.
5. Delete is a soft delete with a reason. Orphaned `PENDING` rows are cleaned up daily.

#### F-16 Clinical Templates and Catalog
1. Doctor or admin creates or edits a template (note, advice, diagram, referral target) → validated → saved with an owner.
2. Doctor applies a template in F-09, which fills fields without overwriting entered data without confirmation.
3. Autocomplete endpoints are read-only and cached. Catalog changes are a controlled import, with a version and audit.

#### F-17 Referring Doctors
1. Admin adds a referring doctor → appears in the referral picker in F-09.
2. Doctor selects a referral target and the Rx or summary carries it.

#### F-18 Notifications and Escalations
1. System events (low rating, failed message, expiring credential, delay, bot escalation) create notifications for target roles.
2. UI polls the unread count every 60 s and the user opens an item to mark it read.
3. Escalations have an owner and a status (`OPEN` → `ACKNOWLEDGED` → `RESOLVED`) with a note. Unacknowledged ones escalate to admin after a set time.

#### F-19 Analytics and Reports
1. User opens `/dashboard` or `/analytics` → server applies role scope (doctor sees own, admin sees all).
2. → Aggregate appointments, no-shows, wait times, feedback. Heavy queries run on a replica or cache.
3. Export to CSV or Excel is audited and respects the same scope. Patient identifiers are excluded unless the role allows.

#### F-20 Audit Log
1. Every sensitive action writes an event: actor, role, entity, action, IP hash, redacted before/after, previous hash.
2. → The application DB role cannot update or delete rows. A nightly job verifies the hash chain and archives to write-once storage.
3. Admin views logs with filters. Viewing is itself audited.

#### F-21 System Configuration
1. Admin edits settings (clinic details, token limits, reminder timings) → validated → audited with before and after.
2. → Cache invalidated. Changes apply to future events only.

#### F-22 Admin and Role Management
1. Superadmin creates a user, assigns a role, and optionally links to a doctor or employee.
2. → Temporary password or invite link, forced change on first login, MFA enrollment.
3. Role change or deactivation triggers the session revocation in F-01.
4. Superadmin cannot remove the last active superadmin.

#### F-23 Consent Withdrawal and Data Requests
1. Patient or guardian requests access, correction, withdrawal, or erasure (front desk, email or WhatsApp).
2. → Verify identity (and guardian authority for minors). Log the request with a deadline tracker.
3. **Withdrawal:** → append a `WITHDRAWN` row, suppress the affected processing at once.
4. **Access:** export the patient's data as a package. **Erasure:** anonymise non-essential fields, keeping clinical records for the statutory retention period, and tell the requester why.
5. Respond within the grievance SLA (`≤ 90 days`) and record completion.

---

### Part B: HRM Flows (Single-Clinic MVP)

#### F-24 Employee Onboarding
1. HR creates the employee (name, designation, department, `FULL_TIME` / `PART_TIME` / `VISITING_CONSULTANT` / `CONTRACT`, join date, reporting manager).
2. → Optionally link logically to an existing admin or doctor account (or create a login with additive role).
3. Upload credentials (F-25) and documents (F-33).
4. → Employee becomes active. Roster and leave balances are initialised for the year.

#### F-25 Credential Tracking and Alerts
1. HR records each credential: type, number (encrypted), issue and expiry date (`@db.Date`), file.
2. → Daily job lists credentials expiring in 60, 30 and 7 days and notifies HR and the employee.
3. Status is **computed dynamically from `expires_on`** when read (never stored).
4. On renewal HR adds the new expiry and file. History is kept.

#### F-26 Credential Check at Sign-Off
1. Triggered by F-09 finalize and F-10 confirm *(behind `CREDENTIAL_ENFORCE_ENABLED` flag during backfill)*.
2. → Look up the doctor's required credential (`NMC` / `STATE_MEDICAL_COUNCIL`) and compare `expires_on` with `CURRENT_DATE` (`Asia/Kolkata`).
3. **Valid:** continue. **Expired or missing:** return `CREDENTIAL_EXPIRED` (`403`), show a renewal banner to the doctor and admin.
4. Emergency override only by a superadmin with a written reason, time-limited and audited.

#### F-27 Leave Request and Approval
1. Employee submits type, dates (`@db.Date`), half-day, reason.
2. → Validate: balance sufficient, no overlap, working days only (excluding `holidays` and weekly offs).
3. → Notify the approver. Approver approves or rejects with a reason.
4. **On approval** (Postgres tx): `SELECT ... FOR UPDATE` on `leave_balances`, deduct `day_count`, set `APPROVED`, write an idempotent `LEAVE_APPROVED` row in `hr_outbox_events`.
5. **Worker handles outbox event** (retryable, idempotent): close the doctor's slots for those dates, flag existing appointments for reschedule, enqueue consent-checked WhatsApp notices, update `/clinic-display`.
6. **Cancellation of approved leave:** restore the balance, emit `LEAVE_CANCELLED` to reopen slots and cancel pending notices.

#### F-28 Attendance
1. Employee checks in with QR, PIN or the app from the clinic network.
2. → Create a session record (`shift_assignment_id`, `work_date`, `session_seq`) with timestamp and source. A second check-in without check-out is rejected.
3. Check-out closes the record and calculates hours (supports split shifts and midnight-crossing night shifts).
4. **Correction:** HR enters the corrected time with `edit_reason`. The original is preserved and audited.
5. Month-end: HR reviews exceptions (missing check-out, late marks) before the payroll export.

#### F-29 Shift Roster
1. HR builds the weekly roster by role, department, and room.
2. → Conflict checks: double booking, rest period, approved leave.
3. Publish → employees see their roster. Swap requests need a second employee's agreement and HR approval.
4. → The on-duty list feeds counters and rooms in the queue and display.

#### F-30 Doctor Payout
1. Payroll admin sets a non-overlapping payout rule (`PER_VISIT` or `FIXED` in `Decimal(12,2)` — `PERCENTAGE` deferred until billing exists) with `effective_from` / `effective_to`.
2. At month end → **Run payout**: count `COMPLETED` appointments only (excluding cancelled, no-show, free follow-ups) using the rule in force, store `PayoutLineItem` rows.
3. Review the `DRAFT` and adjust with a reason if needed (audited).
4. A **second person** (checker ≠ `prepared_by`) **approves** with MFA → sets `locked_at`. Locked statements never change; corrections go in the next period.
5. Mark as paid with a reference.

#### F-31 Payroll Input Export
1. Payroll admin selects a month.
2. → Check that attendance exceptions are closed and payouts approved.
3. Generate a CSV with attendance days, leave taken and payouts, with MFA and an audit entry.
4. Send the file to the CA or external payroll tool. Store the export hash-only for reconciliation.

#### F-32 Employee Exit
1. HR sets `exited_on` and reason.
2. → On the exit date, emits `EMPLOYEE_EXITED`: login disabled, refresh tokens revoked, `token_version++`, future roster and slots cleared.
3. Checklist: return assets, clear dues, collect documents.
4. Records are retained per the retention policy; the employee row is never hard-deleted.

#### F-33 Document Vault
1. HR uploads a document → F-15 upload flow with an employee-document type.
2. Access only for HR, the employee (own), and audited views.
3. Expiring documents trigger reminders like credentials.

---

### Part C: Operational Flows

#### F-34 System Downtime
1. Detect (monitoring alert or staff report) → declare downtime and print the offline schedule.
2. Staff use paper tokens and Rx pads (with doctor reg no.).
3. On recovery, enter paper records within 24 hours, marked `source: 'downtime_reconciliation'`, and check for duplicate tokens.
4. Record the outage in the incident log.

#### F-35 Security Incident and Breach
1. Detect and contain: revoke tokens (`token_version++`), set `AI_ENABLED=false` if involved, block sources, preserve NTP-synced logs.
2. Assess: what data, how many people, covered by CERT-In or DPDP duties.
3. Notify **CERT-In** (`≤ 6 hours` where applicable) and the **Data Protection Board** (without delay, then fuller report), and inform affected individuals/clinics. ⚠️ Confirm exact timing with counsel.
4. Fix root cause, rotate secrets, and close with a post-incident review within 30 days.

#### F-36 Backup Restore Drill
1. Quarterly: restore the latest snapshot into an isolated sandbox.
2. Check row counts, checksums, app boot, and a test login.
3. Record actual restore time against target RPO/RTO. Fix gaps.

#### F-37 Deployment and Rollback
1. Pull request → `gitleaks`, tests, route-security test, peer review.
2. Build, **Trivy** scan, push by digest → staging migration and Playwright E2E.
3. Manual approval → rolling production deploy → readiness probes.
4. On failure, roll back the image automatically. For schema issues, run the tested rollback or snapshot restore.

#### F-38 Model Update (MedGemma 2)
1. New model or prompt candidate → run the golden evaluation set.
2. Compare with the current pinned digest on interaction accuracy and hallucination rate.
3. Pass → deploy by digest to a pilot group → monitor → full rollout. Fail or regression → keep the previous digest, or flip `AI_ENABLED=false`.

---

### B.1 Sequence Diagrams (Highest-Risk Flows)

#### F-05 Atomic Appointment Booking & Token Issuance
```mermaid
sequenceDiagram
    actor Staff as Staff / Patient
    participant API as Express API
    participant DB as PostgreSQL (tx)
    participant Q as Worker / Queue
    participant W as WATI (WhatsApp)

    Staff->>API: POST /api/v1/appointments (patient, doctor, date, pool)
    API->>DB: BEGIN TRANSACTION
    API->>DB: Verify doctor active, no leave override, pool < cap
    API->>DB: Upsert token_counters (+1 atomic lock)
    DB-->>API: token_number
    API->>DB: Insert appointment (unique doctor+date+pool+token)
    API->>DB: Insert audit_log + confirmation job (if consent GRANTED)
    API->>DB: COMMIT
    API-->>Staff: 201 Created (token, ETA, slip)
    Q->>W: Claim job (lease 60s) & send template
    W-->>Q: provider message_id (SENT)
```

#### F-10 Self-Hosted MedGemma 2 Draft & API Sign-Off Gate
```mermaid
sequenceDiagram
    actor Doc as Doctor
    participant API as Express API
    participant Tool as Read-Only Tool Layer
    participant AI as MedGemma 2 (Private VPC)
    participant DB as PostgreSQL

    Doc->>API: POST /api/v1/ai/draft (task_type, prompt, patient_id)
    API->>API: Check AI_ENABLED, concurrency cap, doctorScope
    API->>DB: Verify ai_drafting consent & credential valid (F-26)
    API->>Tool: getDeidentifiedPatientContext(patient_id)
    Tool-->>API: Age category, sex, vitals, meds (no PII)
    API->>AI: POST /v1/chat/completions (delimited prompt)
    AI-->>API: Structured draft text
    API->>DB: Insert ai_audit_logs (model_version, SHA-256 digests, AI_DRAFT)
    API-->>Doc: 200 OK (status: AI_DRAFT, disclaimer)
    Doc->>API: POST /api/v1/ai/drafts/:id/confirm (confirmed: true, diff_reviewed: true)
    API->>DB: Record CLINICIAN_CONFIRMED & promote to MRD
    API-->>Doc: 200 OK (status: CLINICIAN_CONFIRMED)
```

#### F-27 Leave Approval → Outbox → OPD Slot Blocking
```mermaid
sequenceDiagram
    actor HR as HR Manager
    participant API as Express API
    participant PG as PostgreSQL
    participant W as Worker
    participant WA as WATI Queue

    HR->>API: PATCH /api/v1/hr/leave-requests/:id/approve
    API->>PG: BEGIN TRANSACTION
    API->>PG: SELECT leave_balances FOR UPDATE (check >= day_count)
    API->>PG: Reject overlapping APPROVED leaves; deduct days
    API->>PG: Set status=APPROVED + insert hr_outbox_events (LEAVE_APPROVED)
    API->>PG: COMMIT
    API-->>HR: 200 Approved
    W->>PG: Claim PENDING outbox row (idempotent)
    W->>PG: Close DoctorAvailability slots + flag affected appointments
    W->>WA: Enqueue reschedule notices (consent GRANTED only)
    W->>PG: Mark outbox row COMPLETED
```

#### F-30 Doctor Payout (Maker-Checker Immutable Snapshot)
```mermaid
sequenceDiagram
    actor Maker as Payroll Admin (Maker)
    actor Checker as Partner / Owner (Checker)
    participant API as Express API
    participant PG as PostgreSQL

    Maker->>API: POST /api/v1/hr/payouts/run?period=YYYY-MM (MFA)
    API->>PG: Fetch active non-overlapping PayoutRule (PER_VISIT / FIXED)
    API->>PG: Aggregate COMPLETED visits (exclude cancelled/no-show/free follow-up)
    API->>PG: Insert PayoutStatement (DRAFT) + PayoutLineItem rows
    API-->>Maker: 201 DRAFT statement
    Checker->>API: POST /api/v1/hr/payouts/:id/approve (MFA, checker != prepared_by)
    API->>PG: Verify checker != prepared_by; set status=APPROVED, locked_at=now()
    API-->>Checker: 200 Locked immutable snapshot
```

---

### B.2 Canonical API Error-Code Table

| HTTP | `error_code` | Trigger / Meaning | Recovery Action |
| :---: | --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Joi/schema validation failure or missing `diff_reviewed: true` | Display field-level message & fix input |
| `401` | `INVALID_TOKEN` | Malformed or revoked JWT | Clear session and redirect to `/login` |
| `401` | `TOKEN_EXPIRED` | Access token past 15–30m TTL | Run single silent `/auth/refresh`; else redirect to `/login` |
| `403` | `FORBIDDEN` | Authenticated user lacks required RBAC role/scope | Show access restricted notice |
| `403` | `CREDENTIAL_EXPIRED` | Doctor NMC/SMC registration expired or missing at Rx/AI sign-off | Show renewal banner; superadmin override only with audited reason |
| `403` | `CONSENT_REQUIRED` | Missing `ai_drafting` or `whatsapp_reminders` consent | Capture consent via notice before retrying |
| `409` | `DUPLICATE_KEY` | Unique constraint violation (e.g., duplicate token/employee/period) | Refresh record or resolve duplicate cleanly |
| `409` | `POOL_FULL` | Daily `ONLINE` or `WALK_IN` token cap reached | Offer next available date or alternate pool |
| `409` | `LEAVE_CONFLICT` | Insufficient leave balance or overlapping approved leave | Adjust dates or leave type |
| `429` | `RATE_LIMITED` | Too many requests or account temporarily locked | Back off and retry after displayed cooldown |
| `503` | `AI_UNAVAILABLE` | `AI_ENABLED=false` or private MedGemma 2 pod unreachable | Continue clinical documentation manually |
| `503` | `AI_BUSY` | MedGemma 2 in-flight concurrency cap reached | Retry briefly or continue manually |
| `504` | `AI_TIMEOUT` | Inference exceeded `AI_TIMEOUT_MS` | Retry briefly or continue manually |
| `500` | `SERVER_ERROR` | Unhandled server exception | Log with `request_id` to Sentry; show safe recovery text |
