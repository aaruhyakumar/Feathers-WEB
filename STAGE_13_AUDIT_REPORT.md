# STAGE 13 AUDIT REPORT: Returns, Exchanges & Refunds

## Executive Summary

Existing backend infrastructure for returns is **partially implemented**. Frontend UI/UX requires comprehensive enhancement to meet Stage 13 requirements for structured return/exchange experience, transparent refund information, and status tracking.

---

## 1. EXISTING BACKEND INFRASTRUCTURE

### 1.1 Database Schema

#### `returnRequests` Table (src/db/schema.ts:395)
```
Fields:
- id: UUID (primary key)
- orderId: UUID (FK → orders.id, cascade delete)
- orderNumber: Text (reference)
- customerEmail: Text (contact)
- reason: Text (required, up to 400 chars)
- status: returnStatusEnum (default: "requested")
- refundAmountPaise: Integer (default: 0)
- restocked: Boolean (default: false)
- adminNote: Text (optional)
- createdAt: Timestamp
- updatedAt: Timestamp
```

#### Return Status Enum (src/db/schema.ts:73)
```
Values: "requested", "approved", "rejected", "refunded_restocked"

Current Support Level:
✓ requested - Initial submission
✓ approved - Admin approval (backend only)
✓ rejected - Return denied (backend only)
✓ refunded_restocked - Refund completed & item restocked (backend only)
✗ Not supported: Under review, Pickup scheduled, Item received, Quality inspection, Refund initiated, Replacement dispatched
```

### 1.2 API Endpoints

#### POST `/api/orders/return` (src/app/api/orders/return/route.ts)
**Purpose:** Guest return request submission

**Input Validation:**
- `orderNumber`: Required, min 3 chars
- `contact`: Required, min 4 chars (email or phone)
- `reason`: Required, min 5 chars, max 400 chars

**Eligibility Rules:**
- Order status must be "shipped" or "delivered"
- Max 1 active return per order (existing "requested"/"approved" blocks new submissions)
- Rejected returns allow new submission

**Response:**
- Returns created return request object with `id`, `status: "requested"`, `refundAmountPaise`
- Order status automatically updated to `"return_requested"`
- Email notification queued

**Current Limitations:**
- Only reason field accepted (no item selection, quantity, attachments)
- Always refunds full order total (no partial returns)
- No exchange support

#### GET `/api/orders/track` (src/app/api/orders/track/route.ts)
**Purpose:** Guest order lookup with return history

**Input Query Params:**
- `orderNumber`: Order reference
- `contact`: Email or phone (10+ digits for phone)

**Response Includes:**
```json
{
  "order": {
    "items": [...],
    "returns": [
      {
        "id": "uuid",
        "status": "requested|approved|rejected|refunded_restocked",
        "reason": "string",
        "refundAmountPaise": integer,
        "createdAt": "ISO timestamp"
      }
    ]
  }
}
```

---

## 2. EXISTING FRONTEND COMPONENTS

### 2.1 OrderTrackingView Component

**Location:** `src/components/account/OrderTrackingView.tsx`

**Current Features:**
- Order reference, date, payment method/status
- Delivery progress timeline (Confirmed → Processing/Packed → Shipped → Delivered)
- Order items with "Buy again" action
- Shipping address
- Financial breakdown (subtotal, discount, shipping, GST, total)
- **Return History Display** (Section: "Return History") 
  - Shows existing return requests with reason and status
- **Return Submission Form** (conditional, lines ~425-450)
  - Only visible if: order status in ["delivered", "shipped", "invoiced"] AND no active returns
  - Single text input for reason
  - "Submit Return" button
  - Feedback message display

**Interface Definition:**
```typescript
export interface CustomerOrderDetail {
  returns: Array<{
    id: string;
    reason: string;
    status: string;
    createdAt: string;
  }>;
}
```

**Limitations:**
- Return form lacks product/item selection UI
- No quantity selection
- No return reason dropdown
- No comments field
- No supporting image upload UI
- No request review summary before submission
- Return history is minimal (reason + status only)
- No refund amount display
- No status timeline for individual returns
- No clear eligibility messaging
- No policy information or links

### 2.2 Account Page Structure

**Location:** `src/app/account/page.tsx`

**Active Tabs:**
- Overview
- My Orders
- Saved Addresses
- Profile Settings
- Account Security
- Help & Support

**Current Return-Related Access:**
- Returns mentioned only in Overview or as part of order detail view
- No dedicated "Returns" tab or section
- Return history displayed in-line within OrderTrackingView

---

## 3. GAPS vs STAGE 13 REQUIREMENTS

### 3.1 Return Request Interface

**Required (Stage 13):**
- [ ] Order reference display
- [ ] Product image and name
- [ ] Purchased variant display
- [ ] Item selection UI (checkboxes/toggles for multi-item orders)
- [ ] Return quantity input
- [ ] Return reason dropdown/selection
- [ ] Additional comments textarea
- [ ] Supporting image upload (where supported)
- [ ] Policy information section
- [ ] Request review summary before submission

**Current Status:** ❌ MISSING
- Form exists but only accepts reason as text input
- No product selection, quantity, or comments
- No review summary

### 3.2 Exchange Request Interface

**Required (Stage 13):**
- [ ] Original product & variant display
- [ ] Replacement size/variant selection
- [ ] Available replacement options (filtered)
- [ ] Exchange reason
- [ ] Additional comments
- [ ] Price difference display
- [ ] Request summary

**Current Status:** ❌ NOT SUPPORTED
- Backend schema has no `exchanges` or `exchange_requests` table
- API endpoints accept only return requests
- No exchange eligibility rules defined

**Blocking Item:** Backend exchange infrastructure not implemented

### 3.3 Return & Exchange Tracking

**Required (Stage 13):**
- [ ] Status timeline with multiple states
- [ ] Request submitted → Under review → Approved → Pickup scheduled → Item received → Quality inspection → Refund initiated → Refund completed
- [ ] Or: Replacement dispatched state
- [ ] Clear status display

**Current Status:** ⚠️ PARTIAL
- Backend status enum supports: requested, approved, rejected, refunded_restocked
- Frontend shows status but no timeline visualization
- Missing intermediate states: under_review, pickup_scheduled, item_received, quality_inspection, refund_initiated

**Blocking Item:** Backend doesn't support all required status values

### 3.4 Refund Information Display

**Required (Stage 13):**
- [ ] Refund reference
- [ ] Original order amount
- [ ] Eligible refund amount
- [ ] Applicable deductions
- [ ] Final refund amount
- [ ] Refund method
- [ ] Refund status
- [ ] Relevant dates

**Current Status:** ⚠️ MINIMAL
- `refundAmountPaise` available in DB but not prominently displayed
- No refund reference or method information
- No deductions breakdown
- No distinction between estimated vs confirmed

### 3.5 Request History & Consistency

**Required (Stage 13):**
- [ ] Display in existing customer account architecture
- [ ] Request references, product info, type, status, actions
- [ ] Empty, loading, error states
- [ ] No unnecessary standalone dashboard

**Current Status:** ⚠️ PARTIAL
- Returns displayed in OrderTrackingView (within order details)
- Minimal information (reason + status)
- Could be enhanced with better status display and navigation

---

## 4. FRONTEND COMPONENTS TO BUILD/ENHANCE

### 4.1 New Components Needed

1. **ReturnRequestForm.tsx**
   - Product/item selection (checkboxes)
   - Quantity input
   - Reason dropdown
   - Comments textarea
   - Policy info display
   - Review summary modal/section
   - Validation & submission states

2. **ReturnStatusTimeline.tsx**
   - Visual timeline of return status progression
   - Current status highlighting
   - Timeline events with dates
   - Admin notes display

3. **RefundInformationCard.tsx**
   - Refund reference
   - Amount breakdown (original, eligible, deductions, final)
   - Refund method & status
   - Timeline/dates

4. **ExchangeRequestForm.tsx** (Optional - Backend support needed)
   - Original product display
   - Replacement variant selection
   - Available stock filtering
   - Price difference calculation

### 4.2 Components to Enhance

1. **OrderTrackingView.tsx**
   - Add structured return form component
   - Enhance return history display
   - Add refund information section
   - Add return eligibility messaging
   - Add policy links

2. **AccountOrdersPanel.tsx**
   - Display return status badges on order cards
   - Add return action entry point
   - Show active return requests

---

## 5. DESIGN & UX PATTERNS

### Current FEATHERS Design Language
- **Colors:** White/neutral surfaces, #162332 primary navy, #111C28 dark text
- **Typography:** Inter Tight headings, monospace for data
- **Spacing:** 2-6px base units, consistent padding
- **Border Radius:** 12-24px
- **Buttons:** Navy background with white text, hover states
- **Forms:** Border-based inputs, clear labels
- **Status:** Restrained, meaningful status colors

### Recommended Status Colors
- Requested: Neutral gray
- Under Review: Blue (#162332 primary)
- Approved: Green
- Rejected: Red
- Refund Initiated: Blue
- Refund Completed: Green
- Pickup Scheduled: Purple

---

## 6. DEPENDENCIES & BLOCKERS

### Backend Dependencies (For Full Implementation)

1. **Extended Return Status Enum** ❌
   - Needed: "under_review", "pickup_scheduled", "item_received", "quality_inspection", "refund_initiated"
   - Impact: Can't display multi-step tracking timeline
   - Workaround: Use existing 4 states + display dates

2. **Exchange Support** ❌
   - Needed: `exchanges` table, exchange API, eligibility rules
   - Impact: Can't implement exchange request interface
   - Workaround: Document as deferred, focus on returns only

3. **Refund Method & Reference** ❌
   - Needed: `refund_method`, `refund_reference` fields in returnRequests table
   - Impact: Can't display complete refund information
   - Workaround: Show only amount and status

4. **Partial Returns** ❌
   - Current: Full order refund only
   - Needed: Per-item return selection & partial refund calculation
   - Workaround: Return full order only, document as future feature

5. **Attachment Upload** ⚠️ 
   - API validates reason (5-400 chars) but no attachment fields
   - Needed: `attachment_urls` JSONB field, upload endpoint
   - Workaround: Comments field for text-based issue description

---

## 7. IMPLEMENTATION PLAN

### Phase 1: Return Request Interface (Priority High)
1. Create ReturnRequestForm component with:
   - Product/item selection UI
   - Quantity input
   - Reason dropdown (predefined reasons or free text)
   - Comments field
   - Policy information
   - Review summary modal

2. Enhance OrderTrackingView to:
   - Replace basic form with ReturnRequestForm
   - Add return eligibility messaging
   - Add policy links

### Phase 2: Return Tracking & History (Priority High)
1. Create ReturnStatusTimeline component for:
   - Current 4-state display (requested → approved → rejected → refunded_restocked)
   - Status colors and icons
   - Timeline visualization

2. Enhance return history display with:
   - Better formatting
   - Status timeline view
   - Admin notes (if available)

### Phase 3: Refund Information (Priority Medium)
1. Create RefundInformationCard with:
   - Refund amount display
   - Refund status
   - Dates (when available)
   - Current limitations messaging

### Phase 4: Exchange Support (Priority Low - Deferred)
- Document in production backlog
- Wait for backend implementation

### Phase 5: Verification (Priority High)
- TypeScript compilation
- ESLint checks
- Responsive design (mobile/tablet/desktop)
- Consistency with account pages
- Form validation states
- Empty/loading/error states

---

## 8. VERIFICATION CHECKPOINTS

- [ ] All return forms validate input (reason min 5 chars)
- [ ] Return request submission shows loading state
- [ ] Success only after API confirmation
- [ ] Return history displays actual backend data
- [ ] Status colors match design system
- [ ] Mobile responsive layout
- [ ] Forms accessible (labels, focus states)
- [ ] No hardcoded refund amounts or dates
- [ ] Policy links work
- [ ] Consistent with OrderTrackingView styling
- [ ] TypeScript strict mode passes
- [ ] ESLint zero violations

---

## 9. DEFERRED CAPABILITIES

For Production Backlog:
1. Exchange requests (backend not implemented)
2. Partial item returns (backend accepts full order only)
3. Attachment upload (API doesn't support attachments)
4. Extended tracking states (backend enum limited)
5. Refund method & reference fields (not in DB)
6. Courier pickup scheduling (backend integration needed)
7. Quality inspection workflow (admin-only, not customer-facing)

---

## 10. SUMMARY TABLE

| Component | Status | Notes |
|-----------|--------|-------|
| Return Status Enum | ✓ Ready | 4 states supported |
| Return Request API | ✓ Ready | Full order only, reason only |
| Return Tracking API | ✓ Ready | Returns included in order response |
| Order Detail View | ✓ Ready | Partial return display |
| Return Request Form | ✗ Needs Build | Only basic input currently |
| Return Status Timeline | ✗ Needs Build | No visualization |
| Refund Information | ✗ Needs Build | Only amount in DB |
| Exchange Requests | ✗ Backend Needed | Not in schema |
| Account Integration | ⚠️ Partial | Currently in order details only |

---

## Modified Files Generated
- STAGE_13_AUDIT_REPORT.md (This file)

---

## Next Steps
1. Build enhanced ReturnRequestForm component
2. Create ReturnStatusTimeline component
3. Enhance OrderTrackingView integration
4. Add RefundInformationCard
5. Run full verification suite
6. Generate final deliverables report
