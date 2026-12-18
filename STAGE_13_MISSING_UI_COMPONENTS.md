# STAGE 13: Missing UI Components Analysis

## Overview

This document identifies specific UI components that need to be built or enhanced to meet Stage 13 requirements. Analysis based on existing FEATHERS design patterns and form implementations.

---

## 1. COMPONENTS TO BUILD

### 1.1 ReturnRequestForm Component

**Purpose:** Structured, premium return request experience with product selection, item details, reason, and comments.

**Location:** `src/components/account/ReturnRequestForm.tsx`

**Props Interface:**
```typescript
interface ReturnRequestFormProps {
  order: CustomerOrderDetail;
  onSubmitSuccess?: (result: { id: string; status: string; refundAmountPaise: number }) => void;
  onSubmitError?: (error: string) => void;
}
```

**Required Features:**
1. **Order Reference & Summary** (read-only section)
   - Order number and date
   - Total amount
   - Shipping address preview

2. **Product Selection Section**
   - Display all order items with product image, name, variant, quantity
   - Checkboxes to select which items to return (single for now, expand for partial later)
   - Display unit price and total per item
   - For now: Select all items or none (future: partial item selection)

3. **Return Reason Field**
   - Dropdown with predefined reasons OR free text input
   - Suggested reasons (based on ecommerce patterns):
     - Size doesn't fit
     - Defective or damaged
     - Changed mind / No longer needed
     - Other (opens text field)
   - Validation: Min 5 chars, max 400 chars

4. **Additional Comments Field**
   - Optional textarea
   - Placeholder: "Any additional details to help us process your request"
   - Max 500 chars

5. **Policy Information Section**
   - Display key policy info inline:
     - 7-day return window (or dynamic from settings)
     - Non-returnable products note
     - Refund timeline info
   - Link to full returns policy page

6. **Request Review/Summary Section**
   - Selected items list
   - Requested refund amount (calculated or full order total)
   - Reason
   - Comments (if provided)
   - Edit button to go back to form
   - Submit button

7. **Form States:**
   - Idle (ready to submit)
   - Loading (submitting to API)
   - Success (confirmed by API, show confirmation message)
   - Error (validation or API error, show message)

8. **Validation:**
   - Reason field: min 5 chars (enforced by API)
   - At least one item selected
   - Form validation messages
   - Disable submit during loading

**Design Patterns to Follow:**
- Use SupportCentreTab form patterns for field layout
- Use AccountProfilePanel for form styling (rounded-xl inputs, error/success alerts)
- Typography: type-label for labels, text-[13px] for descriptions
- Colors: #111C28 text, #162332 primary action, red for errors, emerald for success
- Border radius: 12px for inputs, 24px for sections
- Spacing: 4px gaps between form fields, 6px padding in containers

**Current Limitation:**
- API only accepts single reason (no item-level data)
- Workaround: Show items but submit full order return for now

---

### 1.2 ReturnStatusTimeline Component

**Purpose:** Visual timeline showing return request progression through supported backend states.

**Location:** `src/components/account/ReturnStatusTimeline.tsx`

**Props Interface:**
```typescript
interface ReturnStatusTimelineProps {
  status: "requested" | "approved" | "rejected" | "refunded_restocked";
  createdAt: string;
  updatedAt: string;
  adminNote?: string | null;
  refundAmountPaise?: number;
}
```

**Required Features:**
1. **Status State Mapping**
   - `requested` → "Return requested" (neutral gray, pending icon)
   - `approved` → "Return approved" (blue, check icon)
   - `rejected` → "Return rejected" (red, x icon)
   - `refunded_restocked` → "Refund completed" (green, check icon)

2. **Timeline Visualization**
   - Vertical or horizontal timeline depending on space
   - Current status highlighted
   - Completed statuses show check mark or icon
   - Pending statuses show loading state
   - Timeline shows dates for each transition

3. **Status Details**
   - Status heading
   - Description of what this means (e.g., "Awaiting admin review")
   - Timeline event (created date, approval date if available)
   - Admin note display (if present and not empty)

4. **Conditional Display**
   - For rejected: Show clear message + reason
   - For approved: Show expected refund amount + timeline
   - For refunded_restocked: Show completion message + dates
   - For requested: Show "awaiting review" message

**Design Pattern:**
- Use FEATHERS status colors:
  - Neutral: #94A3B8
  - Pending: #162332 (primary)
  - Success: #10B981 (emerald)
  - Error: #EF4444 (red)
- Icons: lucide-react icons (Clock, CheckCircle, XCircle, AlertCircle)
- Typography: type-label for status, text-[12px] for details
- Border: Rounded containers with 1px border
- Responsive: Stack vertically on mobile, horizontal on desktop

**Future Extension:**
- When backend adds more status enum values, extend mapping

---

### 1.3 RefundInformationCard Component

**Purpose:** Display transparent refund details showing amounts, status, and timeline.

**Location:** `src/components/account/RefundInformationCard.tsx`

**Props Interface:**
```typescript
interface RefundInformationCardProps {
  returnRequest: {
    id: string;
    status: string;
    refundAmountPaise: number;
    createdAt: string;
    updatedAt?: string;
  };
  orderTotalPaise: number;
  orderDiscountPaise?: number;
}
```

**Required Features:**
1. **Refund Amount Breakdown**
   - Original order amount
   - Deductions (placeholder for future: shipping, restocking fee, etc.)
   - Refund amount (actual)
   - Format as table or stacked list

2. **Refund Status & Timeline**
   - Status label (Pending, Completed, etc.)
   - Status color indicator
   - Created date
   - Expected or actual refund date (when available)

3. **Refund Method**
   - Display "Method: Original payment method" (not in DB yet)
   - Placeholder until backend provides method field

4. **Important Notes**
   - For status "requested": "Awaiting review. Refund timelines subject to admin approval."
   - For status "approved": "Approved. Refund processing started."
   - For status "refunded_restocked": "Refund completed. Check your bank account."
   - For status "rejected": "Return request was not approved."

5. **Estimation vs Confirmation**
   - Clearly label if amounts are estimated vs confirmed
   - Only show as "confirmed" when status is refunded_restocked

**Design Pattern:**
- Card layout: rounded-2xl, border border-black/15
- Typography: type-label for headings, font-mono for amounts
- Amount display: formatINR function
- Status badge: Rounded pill with color-coded background
- Spacing: Consistent 2-4px base units

---

### 1.4 ReturnHistoryList Component

**Purpose:** Display list of existing return requests in order details or account returns section.

**Location:** `src/components/account/ReturnHistoryList.tsx`

**Props Interface:**
```typescript
interface ReturnHistoryListProps {
  returns: Array<{
    id: string;
    status: "requested" | "approved" | "rejected" | "refunded_restocked";
    reason: string;
    refundAmountPaise: number;
    createdAt: string;
  }>;
  expandable?: boolean;
  onReturnClick?: (returnId: string) => void;
}
```

**Required Features:**
1. **Return Item Display (List)**
   - Return reference/ID
   - Status badge (color-coded)
   - Item details (if available from order)
   - Refund amount
   - Created date
   - Admin note (if available and not empty)

2. **Empty State**
   - "No return requests for this order"
   - Encourage user to submit if eligible

3. **Individual Return Details (Expandable)**
   - Collapsible row or modal
   - Show full reason text
   - Show all timeline/status info
   - Show refund breakdown
   - Show admin notes if present

4. **Actions**
   - View details button (if expandable)
   - Track return button (links to tracking or status page)

5. **States:**
   - Empty (no returns)
   - Single return (most common)
   - Multiple returns (future: if same order allows retry after rejection)
   - Loading
   - Error

**Design Pattern:**
- List container: Divide by border, rounded corners
- Each row: p-5, hover effect on expandable rows
- Status badge: Rounded pill, 11px text, semibold
- Typography: Consistent with AccountOrdersPanel
- Icons: lucide-react for status/actions

---

### 1.5 ExchangeRequestForm Component (Deferred)

**Purpose:** Exchange request interface (documented as deferred, backend not implemented)

**Location:** `src/components/account/ExchangeRequestForm.tsx` (placeholder)

**Status:** ⚠️ **DEFERRED - Backend not implemented**

**Reason:** No `exchanges` table or exchange API endpoints exist. Requires backend schema and API first.

**What Would Be Needed (for future):**
- Original product and variant display
- Replacement variant selection with stock filtering
- Exchange reason field
- Price difference calculation (if applicable)
- Request summary before submission
- Support for size swaps, color changes, model upgrades

**Production Backlog Item:** "Implement exchange infrastructure (database, API, eligibility rules)"

---

## 2. COMPONENTS TO ENHANCE

### 2.1 OrderTrackingView.tsx Enhancements

**Current State:**
- Basic return form with single text input
- Minimal return history display
- No refund information

**Enhancements Required:**

1. **Replace Basic Form with ReturnRequestForm**
   ```typescript
   // Old: Simple input + button
   // New: Full-featured component with product selection, review, etc.
   {shouldShowReturnForm && <ReturnRequestForm order={order} />}
   ```

2. **Enhance Return History Display**
   ```typescript
   // Old: Simple reason + status
   // New: Use ReturnHistoryList component
   {order.returns.length > 0 && (
     <ReturnHistoryList 
       returns={order.returns}
       expandable={true}
     />
   )}
   ```

3. **Add Return Eligibility Messaging**
   - Show clear message if order is eligible for return
   - Show why order is not eligible if status doesn't match
   - Display 7-day return window info
   - Link to returns policy

4. **Add Refund Information Section (if return exists)**
   ```typescript
   {order.returns.length > 0 && order.returns[0].status === "refunded_restocked" && (
     <RefundInformationCard 
       returnRequest={order.returns[0]}
       orderTotalPaise={order.totalPaise}
     />
   )}
   ```

5. **Add Return Status Timeline (if return exists)**
   ```typescript
   {order.returns.length > 0 && (
     <ReturnStatusTimeline 
       status={order.returns[0].status}
       createdAt={order.returns[0].createdAt}
     />
   )}
   ```

---

### 2.2 AccountOrdersPanel.tsx Enhancements

**Current State:**
- Shows list of orders with status
- "View details" action

**Enhancements Required:**

1. **Add Return Status Badge**
   - If order has active return, show badge (e.g., "Return in progress")
   - Color-coded by return status

2. **Add Return Action Entry Point**
   - If order is eligible, show "Request return" or "Start return" button
   - Quick action without opening full order view

3. **Return Request Count**
   - Show "(1 return in progress)" or similar on order card

---

### 2.3 Account Page Structure

**Current State:**
- Returns mentioned in Support Centre tab
- Return form in Order details

**Enhancements Required:**

1. **Consider: Dedicated Returns Tab** (Optional)
   - If multiple returns expected, could consolidate view
   - For now: Keep in order details (less friction)

2. **Return Request Notifications**
   - Show badge in sidebar if return needs attention
   - Queue email notifications from API

---

## 3. SHARED UI PATTERNS

### 3.1 Form Field Styling (Existing)
Used in: AccountProfilePanel, SupportCentreTab

```typescript
// Label
<label className="block text-[13px] font-medium text-[#111C28]">
  Label Text <span className="text-red-700">*</span>
</label>

// Input
<input
  className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
/>

// Select
<select
  className="w-full h-11 rounded-xl border border-[#111C28]/20 bg-white px-3.5 text-[14px] text-[#111C28] focus:outline-none focus:border-[#162332]"
/>

// Textarea
<textarea
  className="w-full rounded-xl border border-[#111C28]/20 bg-white px-3.5 py-2.5 text-[14px] text-[#111C28] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#162332]"
/>
```

### 3.2 Alert Components (Existing)
Used in: AccountProfilePanel, SupportCentreTab

```typescript
// Error Alert
<div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-2 text-[13px] font-medium text-red-800">
  <AlertCircle size={15} className="shrink-0 mt-0.5" />
  <span>{error}</span>
</div>

// Success Alert
<div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2 text-[13px] font-medium text-emerald-800">
  <Check size={15} className="shrink-0" />
  <span>{feedback}</span>
</div>
```

### 3.3 Section Container (Existing)
Used in: AccountProfilePanel, SupportCentreTab

```typescript
<section className="rounded-2xl border border-[#111C28]/12 bg-white p-6 sm:p-8 space-y-6">
  <div className="space-y-1">
    <h2 className="text-[20px] font-bold text-[#111C28]" style={{ fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif' }}>
      Section Title
    </h2>
    <p className="text-[13.5px] text-[#475569]">
      Description or subtitle
    </p>
  </div>
</section>
```

### 3.4 Button Styling (Existing)
Used in: AccountProfilePanel, SupportCentreTab

```typescript
// Primary Button
<button
  type="submit"
  disabled={busy}
  className="min-h-[42px] h-11 px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
>
  <Icon size={14} />
  <span>{busy ? "Loading..." : "Action"}</span>
</button>

// Secondary Button
<button
  type="button"
  className="px-3.5 py-1.5 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
>
  Edit
</button>
```

---

## 4. MISSING API DATA FIELDS

The following fields exist in the database but aren't exposed by current APIs:

| Field | Table | Purpose | Current Status |
|-------|-------|---------|-----------------|
| `refundAmountPaise` | returnRequests | Refund amount | ✓ Returned by /api/orders/track |
| `adminNote` | returnRequests | Staff notes | ✓ Available in DB, not in API response |
| `restocked` | returnRequests | Item restocked status | ✓ Available in DB, not in API response |
| Refund method | returnRequests | How customer is refunded | ✗ Not in DB |
| Refund reference | returnRequests | Refund transaction ID | ✗ Not in DB |
| Return items list | returnRequests | Items being returned | ✗ Not in DB (full order only) |

---

## 5. IMPLEMENTATION PRIORITY

### Phase 1 (High Priority) - Core Return Flow
1. ✅ Audit complete
2. ⏳ Build ReturnRequestForm (replace basic form)
3. ⏳ Build ReturnStatusTimeline (visualize status)
4. ⏳ Enhance OrderTrackingView (integrate new components)
5. ⏳ Build ReturnHistoryList (enhanced history display)

### Phase 2 (Medium Priority) - Transparency
1. ⏳ Build RefundInformationCard
2. ⏳ Enhance return info display

### Phase 3 (Optional) - Enhancements
1. ⏳ Enhance AccountOrdersPanel (return badges)
2. ⏳ Consider dedicated Returns tab

### Phase 4 (Deferred) - Future
1. ⏹️ Build ExchangeRequestForm (wait for backend)
2. ⏹️ Support partial returns
3. ⏹️ Support attachments
4. ⏹️ Support courier pickup scheduling

---

## Summary

**Components to Build:**
- ReturnRequestForm.tsx (HIGH priority)
- ReturnStatusTimeline.tsx (HIGH priority)
- ReturnHistoryList.tsx (HIGH priority)
- RefundInformationCard.tsx (MEDIUM priority)
- ExchangeRequestForm.tsx (DEFERRED)

**Components to Enhance:**
- OrderTrackingView.tsx (integrate new components)
- AccountOrdersPanel.tsx (add return indicators)

**Total New Code:** ~1200-1500 lines of TypeScript/React
**Estimated Effort:** 4-6 hours for full implementation + verification

**Design Consistency:** All components follow existing FEATHERS patterns from AccountProfilePanel and SupportCentreTab

**Blocking Issues:** None for returns. Exchange support deferred pending backend implementation.
