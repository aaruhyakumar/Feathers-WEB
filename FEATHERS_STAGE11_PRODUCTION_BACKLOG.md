# FEATHERS Stage 11: Production-Readiness Backlog

**Date:** December 17, 2026  
**Stage:** 11 - Account Page Refinements & Closure  
**Status:** Code changes complete, verification items deferred to backlog

---

## Overview

Stage 11 implemented customer account refinements with verified code quality. This document consolidates all untested functionality and backend capabilities that require real execution or authorization with test accounts.

**Important Distinction:**
- ✓ **Structural Code Review:** All code paths verified as syntactically correct and logically sound via TypeScript, ESLint, and manual inspection
- ✗ **Functional Verification:** Actual end-to-end execution with authorized test accounts NOT PERFORMED in this stage

---

## Deferred Functional Tests (Requires Authorized Test Accounts)

### Authentication & Session Management

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Customer registration with Terms/Privacy acceptance | Functional | Deferred | Requires test account creation; form structure verified |
| Sign-in with email/password | Functional | Deferred | Session cookie handling verified in code; actual login not tested |
| Session persistence across page reloads | Functional | Deferred | JWT cookie structure correct; persistence not verified in browser |
| Session invalidation on sign-out | Functional | Deferred | Logout API call verified; actual session cleanup not tested |
| Redirect loop prevention (safe redirect targets) | Functional | Deferred | `getSafeRedirectTarget()` logic verified; attack vectors not tested |

### Password Management

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Password change with validation | Functional | Deferred | Form validation logic verified; API call not tested |
| Password change persistence to database | Functional | Deferred | Backend endpoint exists; actual update not verified |
| Current password verification requirement | Functional | Deferred | Validation logic present; not tested with live password |
| Password recovery help messaging | Functional | Deferred | UI text verified as accurate; backend feature pending |
| Forgot password automated reset endpoint | Backend | Blocked | **Not implemented** - documented in UI as pending feature |

### Profile & Account Settings

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Profile name update persistence | Functional | Deferred | Form submission verified; database update not tested |
| Profile phone number update | Functional | Deferred | Field validation and submission verified; persistence not tested |
| Email field locked state | Functional | Deferred | UI lock icon and explanation verified; backend email verification not implemented |
| Email change verification flow | Backend | Blocked | **Not implemented** - UI correctly prevents email change |
| Notification preference persistence | Functional | Deferred | Toggle switch implementation verified; preference save not tested |
| Notification preference retrieval on page load | Functional | Deferred | API endpoint structure verified; actual preference sync not tested |

### Address Management

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Create new delivery address | Functional | Deferred | Form validation logic verified; database INSERT not tested |
| Edit existing delivery address | Functional | Deferred | Prepopulation and submission verified; UPDATE not tested |
| Delete delivery address | Functional | Deferred | Confirmation logic verified; DELETE not tested |
| Set default delivery address | Functional | Deferred | Radio button logic verified; PATCH not tested |
| PIN code format validation (6-digit) | Functional | Verified | Regex validation checked in code |
| Phone number validation (8+ digits) | Functional | Verified | Validation logic present in code |
| Saved address retrieval on page load | Functional | Deferred | API fetch structure verified; actual data load not tested |
| Saved address selection during checkout | Functional | Deferred | Address dropdown population verified; checkout flow not tested |

### Order Management

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Non-empty customer order history display | Functional | Deferred | Order list UI structure verified; actual order data not tested with real orders |
| Order status badge styling (Paid, Delivered, etc.) | Functional | Verified | Status mapping logic verified in code |
| Recent orders preview on account overview | Functional | Deferred | UI structure verified; order data fetching not tested |
| View full order details | Functional | Deferred | Detail modal structure verified; navigation not tested |
| Download order invoice (PDF) | Functional | Deferred | Invoice link generation verified; PDF generation not tested |
| Return request submission | Functional | Deferred | Form submission verified; API endpoint not tested |
| Return request authorization (customer owns order) | Functional | Deferred | Order ownership check logic present in code; authorization not tested |

### Guest Order Tracking

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Guest order lookup by order number & email | Functional | Deferred | Form submission and validation verified; actual lookup not tested |
| Guest order lookup by order number & phone | Functional | Deferred | Form fields present; phone lookup logic not tested |
| Authorization check (email/phone match) | Functional | Deferred | Authorization logic structure verified; not tested with actual orders |
| Rate limiting on guest lookup | Backend | Deferred | No rate limiting currently implemented |
| Guest order return request submission | Functional | Deferred | Form submission verified; authorization not tested |

### Wishlist Management

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Wishlist synchronization on sign-in | Functional | Deferred | Guest-to-customer merge logic verified in code; actual sync not tested |
| Duplicate prevention during wishlist merge | Functional | Deferred | Deduplication logic (Set-based) verified; actual merge not tested |
| Wishlist collection creation | Functional | Deferred | Form submission and storage logic verified; persistence not tested |
| Wishlist collection sharing | Functional | Deferred | Share token generation verified; actual sharing not tested |
| Wishlist item saved price snapshot | Functional | Deferred | Price capture logic verified; storage not tested |
| Wishlist item preferred variant selection | Functional | Deferred | UI selection verified; persistence not tested |
| Wishlist back-in-stock alert toggle | Functional | Deferred | Toggle logic verified; notification delivery not tested |
| Wishlist price-drop alert toggle | Functional | Deferred | Toggle logic verified; notification delivery not tested |

### Support & Help

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Support request form submission | Functional | Deferred | Form validation and submission verified; database persistence not tested |
| Support request topic selection | Functional | Verified | Five predefined topics present and selectable in code |
| Support request with related order | Functional | Deferred | Order dropdown population verified; order linking not tested |
| Support request persistence to database | Functional | Deferred | API endpoint structure verified; actual save not tested |
| Admin visibility of submitted requests | Functional | Deferred | Admin endpoint structure exists; authorization and retrieval not tested |
| Support request status tracking | Functional | Deferred | Status field present in schema; actual status updates not tested |

### Authentication Isolation

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Customer session isolation from admin sessions | Functional | Deferred | Separate cookie names and endpoints verified; isolation not tested with actual sessions |
| Customer cannot access `/admin/*` routes | Functional | Deferred | Middleware checks present; authorization not tested with real accounts |
| Admin cannot access customer account data via `/api/customer/*` | Functional | Deferred | Endpoint isolation verified in code; cross-auth breach not tested |
| Admin authentication required for admin dashboard | Functional | Deferred | Auth middleware present; enforcement not tested |

### Mobile & Accessibility

| Item | Test Type | Status | Notes |
|------|-----------|--------|-------|
| Mobile responsiveness on account pages | Visual | Deferred | CSS breakpoints verified (mobile <640px, tablet 640-1024px, desktop >1024px); actual mobile device rendering not tested |
| Touch target sizes (minimum 44px) | Visual | Deferred | Button dimensions verified in CSS; touch interaction not tested |
| Keyboard navigation (Tab order) | Accessibility | Deferred | HTML semantic structure verified; actual keyboard testing not performed |
| Focus indicators visibility | Visual | Deferred | Focus styles present in CSS; actual focus behavior not tested |
| Screen reader ARIA labels | Accessibility | Deferred | ARIA roles and labels present in JSX; screen reader compatibility not tested |
| Toggle switch accessibility | Accessibility | Verified | `role="switch"` and `aria-checked` attributes present in code |
| Form validation error announcements | Accessibility | Deferred | Error messages in JSX; announcement to screen readers not tested |
| Keyboard focus trap in modals | Accessibility | Deferred | Modal structure present; focus trap not tested in live browser |

---

## Backend Capabilities Not Yet Implemented

### Email & Notifications

| Feature | Status | Required For | Notes |
|---------|--------|--------------|-------|
| Email verification flow | Not Implemented | Email change, sign-up confirmation | Requires email service integration |
| Automated password reset emails | Not Implemented | Forgot password recovery | Currently requires manual support contact |
| Order status update emails | Not Implemented | Order notifications | Notifications table has `queued` status but no sender |
| Wishlist back-in-stock emails | Not Implemented | Inventory alerts | Backend trigger + email service needed |
| Price drop notification emails | Not Implemented | Price drop alerts | Requires price monitoring + email sender |
| SMS notifications (optional) | Not Implemented | Order + account alerts | Would require SMS provider integration |

### Authentication & Security

| Feature | Status | Required For | Notes |
|---------|--------|--------------|-------|
| Two-factor authentication (2FA) | Not Implemented | Enhanced account security | Can be added to Account security tab when ready |
| Email change verification | Not Implemented | Email updates | UI correctly blocks email change without this |
| Session invalidation on suspicious activity | Not Implemented | Fraud prevention | Could be added with rate limiting |
| Rate limiting on authentication endpoints | Not Implemented | Brute-force protection | Currently no rate limiting on login/registration |

### Admin Operations

| Feature | Status | Required For | Notes |
|---------|--------|--------------|-------|
| Mock API to PostgreSQL migration | Deferred | Admin dashboard consistency | Currently 21/25 admin routes mutate volatile `mockAdminApi` store (see FEATHERS_PROJECT_STATUS.md) |
| Inventory synchronization | Deferred | Stock accuracy | Product inventory managed in memory, not Postgres |
| Order fulfillment workflows | Deferred | Order management | Admin order operations currently in mock store |

---

## Code Quality Status

### Compilation & Linting

```
✓ TypeScript: 0 errors (compiled in 521ms)
✓ ESLint: 0 errors, 0 warnings
✓ Files checked: AccountSecurityPanel, ProductDetailClient, WishlistProductCard, AccountProfilePanel
```

### No Breaking Changes
- All existing functionality preserved
- No database schema modifications required
- Backwards compatible with existing sessions
- Previous account pages unaffected

---

## Completed Stage 11 Refinements (Verified)

| Refinement | Implementation | Status |
|-----------|-----------------|--------|
| Wishlist image container dimensions | Standardized to aspect-square across all categories | ✓ Verified |
| Product image object-fit | Contains without stretching or cropping | ✓ Verified |
| Product card alignment | Names, prices, buttons aligned consistently | ✓ Verified |
| Customer name formatting | First name in title case in welcome heading | ✓ Verified |
| Recently Viewed restriction | Removed from account area, kept on product pages and wishlist | ✓ Verified |
| Section headings | All standardized to sentence case | ✓ Verified |
| Empty order message | Neutral wording: "Start shopping to see your orders here." | ✓ Verified |
| Terms & Privacy links | Added below auth button for registration and sign-in | ✓ Verified |
| Wishlist sync messaging | Context-aware for sign-in vs registration | ✓ Verified |
| Notification toggle switches | Replaced On/Off pills with accessible HTML5 toggles | ✓ Verified |
| Email verification messaging | Corrected to reflect actual backend status (not verified) | ✓ Verified |

---

## Next Steps & Recommendations

1. **Execute functional tests** with authorized test accounts to validate all deferred items
2. **Implement backend features** (email verification, password reset, notifications) as listed above
3. **Migrate admin mock API** to PostgreSQL for consistent data models
4. **Add rate limiting** to authentication endpoints
5. **Execute accessibility testing** with real screen readers and keyboard navigation
6. **Test on physical mobile devices** for touch interaction and responsive behavior
7. **Set up automated test suites** for account workflows to prevent regression

---

**Document Status:** Complete  
**Last Updated:** 2026-12-17  
**Prepared By:** FEATHERS Development Team
