# STAGE 13 PRODUCTION BACKLOG

## Deferred Backend Dependencies

This document lists capabilities that require backend implementation to fully support customer-facing returns, exchanges, and refunds experiences. These items are deferred from Stage 13 (frontend-only) but essential for future production completeness.

---

## High Priority (Pre-Production)

### 1. Exchange Infrastructure
**Status:** ❌ Not Implemented  
**Impact:** Medium  
**Effort:** 40-60 hours (backend)

**What's Missing:**
- `exchanges` database table with schema
- Exchange API endpoints (`POST /api/orders/exchange`)
- Exchange eligibility rules and validation
- Exchange status enum and tracking
- Courier integration for exchange shipments
- Replacement stock availability checking

**What Frontend Can't Do:**
- Cannot display exchange entry points
- Cannot show available replacement variants
- Cannot calculate price differences
- Cannot display exchange status tracking

**Blockers:**
- Requires database schema changes
- Requires new API endpoints
- Requires eligibility rule definition
- Requires payment processing for price differences

**Production Backlog Item:**
```
Title: Implement Exchange Requests (Full Stack)
Components: Database, API, Admin interface, Customer frontend
Effort: 60+ hours
Dependency: Stage 13 frontend (builds on return infrastructure)
Acceptance Criteria:
- Exchange requests stored in database
- Eligibility validated on submission
- Replacement variant selection with stock filtering
- Price differences calculated and charged/refunded
- Exchange status tracking through fulfillment
- Customer notifications at each stage
```

---

### 2. Extended Return Status Enum
**Status:** ⚠️ Partially Implemented  
**Current:** `requested`, `approved`, `rejected`, `refunded_restocked`  
**Missing:** `under_review`, `pickup_scheduled`, `item_received`, `quality_inspection`, `refund_initiated`

**Impact:** Medium  
**Effort:** 8-10 hours (backend)

**What's Missing:**
- Database enum migration
- Status transition logic in return processing workflow
- Admin endpoints to update return status
- Customer notification triggers for new statuses

**What Frontend Can't Do:**
- Cannot display multi-step tracking timeline
- Must collapse intermediate statuses into 4 states
- Cannot show detailed inspection status
- Cannot show pickup scheduling details

**Workaround:**
- Current 4-state enum supports basic workflow
- Frontend groups intermediate statuses
- Timeline shows only final 4 states

**Production Backlog Item:**
```
Title: Extend Return Status Enum (Backend)
Components: Database migration, Return processing workflow
Effort: 10 hours
Dependency: None (can enhance after Stage 13)
Acceptance Criteria:
- Database enum includes all 9 states
- Status transitions validated
- Admin can update return status
- Notifications triggered per state change
```

---

### 3. Refund Method & Reference Fields
**Status:** ❌ Not in Database  
**Missing Fields:** `refund_method`, `refund_reference`, `refund_initiated_at`, `refund_completed_at`

**Impact:** Medium  
**Effort:** 6-8 hours (backend)

**What's Missing:**
- Database schema fields for refund metadata
- Refund method selection/validation
- Refund reference generation (transaction ID)
- Refund processing API updates
- Refund status tracking

**What Frontend Can't Do:**
- Cannot display which payment method refund is going to
- Cannot show refund reference number for customer support
- Cannot display refund processing timestamps
- Cannot distinguish between initiated and completed refunds

**Workaround:**
- Show "Original payment method" as placeholder
- Use return ID as refund reference proxy
- Display refund date ranges instead of exact times

**Production Backlog Item:**
```
Title: Add Refund Metadata Fields (Backend)
Components: Database schema, Payment processing, Refund API
Effort: 8 hours
Dependency: None (can add after Stage 13)
Acceptance Criteria:
- Refund method stored per return request
- Refund reference generated and stored
- Refund timestamps tracked
- API exposes refund metadata to frontend
```

---

## Medium Priority (Post-Production)

### 4. Partial Item Returns
**Status:** ❌ Not Supported  
**Current:** Full order returns only  
**Missing:** Per-item return selection and quantity tracking

**Impact:** Medium  
**Effort:** 20-30 hours (backend)

**What's Missing:**
- Return line items table (many-to-many orders ↔ returnRequests)
- Per-item quantity and reason storage
- Partial refund calculation logic
- API changes to accept item-level data
- Admin interface for per-item approval/rejection

**What Frontend Can't Do:**
- Cannot let customers select which items to return
- Cannot show per-item return reasons
- Cannot display partial refund calculations
- Cannot show partial return approval (if some items rejected)

**Workaround:**
- Current form accepts full order returns
- Comment field allows noting specific items
- Return reason must encompass all items

**Production Backlog Item:**
```
Title: Implement Partial Item Returns (Full Stack)
Components: Database schema, Return API, Return form frontend
Effort: 30 hours
Dependency: Stage 13 (adds to return infrastructure)
Acceptance Criteria:
- Customers can select subset of items to return
- Partial refund calculated per item
- Admin can approve/reject per item
- Invoice shows partial return amounts
```

---

### 5. Attachment Upload Support
**Status:** ⚠️ Partially Supported  
**Current:** Text comments only  
**Missing:** File upload for damage photos, videos

**Impact:** Low-Medium  
**Effort:** 12-16 hours (backend)

**What's Missing:**
- File upload endpoint
- Storage backend (S3, local, etc.)
- Virus scanning/validation
- Attachment metadata table
- Admin interface to view attachments
- Customer attachment retrieval

**What Frontend Can't Do:**
- Cannot upload file attachments
- Cannot display upload progress
- Cannot show uploaded files in return details
- Cannot allow admin to preview attachments

**Workaround:**
- Comments field for text descriptions
- Customers can reference external evidence
- Admin can contact for additional documentation

**Production Backlog Item:**
```
Title: Implement Return Attachment Upload (Full Stack)
Components: File storage, Upload API, Return table schema
Effort: 16 hours
Dependency: None (can add after Stage 13)
Acceptance Criteria:
- Customers can upload images/videos
- Files validated (virus scan, size limits)
- Admin can preview attachments
- Attachments downloadable by customer
```

---

### 6. Courier Integration
**Status:** ❌ Not Implemented  
**Missing:** Automated pickup scheduling and tracking

**Impact:** Low-Medium  
**Effort:** 24-32 hours (backend)

**What's Missing:**
- Courier API integrations (Shiprocket, Delhivery, etc.)
- Pickup request automation
- Tracking number generation
- Tracking event webhooks
- Admin pickup management interface

**What Frontend Can't Do:**
- Cannot display "Pickup scheduled" status automatically
- Cannot show tracking details to customers
- Cannot link to courier tracking
- Cannot display pickup location/time

**Workaround:**
- Admin manually schedules pickups
- Tracking entered manually
- Customers contact support for pickup details

**Production Backlog Item:**
```
Title: Implement Courier Integration (Backend)
Components: Third-party APIs, Return processing, Webhooks
Effort: 32 hours
Dependency: None (can add after Stage 13)
Acceptance Criteria:
- Automated pickup request creation
- Tracking number assigned automatically
- Customer sees tracking link in return details
- Pickup events update return status
```

---

### 7. Quality Inspection Workflow
**Status:** ❌ Not Implemented  
**Missing:** Admin inspection form and checklists

**Impact:** Low  
**Effort:** 16-20 hours (backend)

**What's Missing:**
- Inspection checklist template
- Admin inspection UI
- Inspection result storage
- Conditional approval/rejection based on inspection
- Deduction logic for damaged/used items

**What Frontend Can't Do:**
- Cannot display inspection results to customers
- Cannot show deductions breakdown
- Cannot explain damage-based refund reduction

**Workaround:**
- Use admin note field for inspection info
- Full refunds until inspection process added

**Production Backlog Item:**
```
Title: Implement Quality Inspection Workflow (Backend)
Components: Admin UI, Inspection result storage, Deduction rules
Effort: 20 hours
Dependency: None (can add after Stage 13)
Acceptance Criteria:
- Admin can inspect and document condition
- Inspection results trigger approval/partial refund
- Deductions calculated based on damage
- Customer sees inspection results
```

---

## Low Priority (Enhancement)

### 8. Rate Limiting on Return Requests
**Status:** ❌ Not Implemented  
**Missing:** Protection against abuse

**Impact:** Low  
**Effort:** 4-6 hours (backend)

**What's Missing:**
- Rate limit rules (max returns per customer/timeframe)
- Rate limit enforcement middleware
- Rate limit error responses
- Admin override capability

**What Frontend Can't Do:**
- Cannot disable submit button based on rate limits
- Cannot show rate limit messages proactively

**Workaround:**
- API will reject if limit exceeded
- Error message shown after submission attempt

**Production Backlog Item:**
```
Title: Add Rate Limiting to Return Requests
Components: Middleware, Rate limiting logic
Effort: 6 hours
Dependency: None (can add after Stage 13)
Acceptance Criteria:
- Max 3 return requests per customer per 30 days
- Rate limit errors returned with retry timing
- Admin can adjust limits
```

---

### 9. Admin Return Management Dashboard
**Status:** ❌ Not Implemented  
**Missing:** Staff interface to manage returns

**Impact:** Low  
**Effort:** 24-32 hours (frontend)

**What's Missing:**
- Admin dashboard for pending returns
- Bulk action capabilities
- Filtering and search
- Return approval/rejection UI
- Inspection notes entry
- Refund processing interface

**Note:** This is out of scope for customer-facing Stage 13.

**Production Backlog Item:**
```
Title: Build Admin Return Management Dashboard (Frontend)
Components: New admin pages, Return management UI
Effort: 32 hours
Dependency: Stage 13 return infrastructure
Acceptance Criteria:
- List pending, approved, rejected returns
- Filter by status, date, customer, order
- Approve/reject with notes
- Process refunds manually
- View return history
```

---

## Cumulative Production Backlog Summary

| Item | Priority | Effort | Blocker | Status |
|------|----------|--------|---------|--------|
| Exchange Infrastructure | High | 60h | Yes | Not Started |
| Extended Status Enum | High | 10h | No | Deferred |
| Refund Metadata Fields | High | 8h | No | Deferred |
| Partial Item Returns | Medium | 30h | No | Deferred |
| Attachment Upload | Medium | 16h | No | Deferred |
| Courier Integration | Medium | 32h | No | Deferred |
| Quality Inspection | Medium | 20h | No | Deferred |
| Rate Limiting | Low | 6h | No | Deferred |
| Admin Dashboard | Low | 32h | No | Deferred |

**Total Backend Effort:** 214 hours  
**Total Frontend Effort:** 32 hours  
**Combined:** 246 hours

---

## Implementation Recommendations

### Phase 1 (Immediate Post-Stage 13)
1. Extended Status Enum
2. Refund Metadata Fields
3. Rate Limiting

**Why:** Low effort, high value for customer experience

### Phase 2 (1-2 Months)
1. Partial Item Returns
2. Attachment Upload
3. Courier Integration

**Why:** Major features customers expect; moderate effort

### Phase 3 (2-3 Months)
1. Admin Dashboard
2. Quality Inspection Workflow

**Why:** Internal process improvement; enables better operations

### Phase 4 (Quarterly)
1. Exchange Infrastructure

**Why:** Highest effort; depends on Phase 1-2 work

---

## Notes

- Stage 13 is **fully functional** for basic return workflows with existing backend
- All deferred items are truly optional for MVP
- Frontend is production-ready independent of these dependencies
- Each backend item can be added incrementally without breaking existing UI
- Stage 13 frontend designed to gracefully handle future feature additions
