# Stage 14 — Verification Checklist

**Complete this checklist to verify Stage 14 is working correctly.**

---

## ✅ Build Verification

- [ ] Run `npm run build`
  - [ ] Completes without errors
  - [ ] TypeScript passes
  - [ ] Shows "Compiled successfully"
  - [ ] Shows routes: `/brands`, `/brands/yonex`, `/offers`

- [ ] Run `npm run lint`
  - [ ] No errors in new files
  - [ ] All ESLint checks pass

- [ ] Run `npm run dev`
  - [ ] Dev server starts
  - [ ] No console errors

---

## ✅ Route Verification

### Brands Landing Page

- [ ] Navigate to `http://localhost:3000/brands`
  - [ ] Page loads without errors
  - [ ] Title: "Badminton brands" appears
  - [ ] One brand card visible (Yonex)
  - [ ] Product count: "35 products" shown
  - [ ] Description text appears

### Individual Brand Page

- [ ] Navigate to `http://localhost:3000/brands/yonex`
  - [ ] Page loads without errors
  - [ ] Breadcrumb shows: Home / Brands / Yonex
  - [ ] Brand name and description visible
  - [ ] Product count displayed
  - [ ] Link to browse products works

### Offers Landing Page

- [ ] Navigate to `http://localhost:3000/offers`
  - [ ] Page loads without errors
  - [ ] Title: "Special offers" appears
  - [ ] "Limited-time savings" badge visible
  - [ ] Product cards show discounts
  - [ ] 6 products displayed (all with compareAtPrice)
  - [ ] Discount badges show percentages (8–13%)
  - [ ] Category cards visible

---

## ✅ Navigation

- [ ] Header shows "Brands" link
  - [ ] Link points to `/brands`
  - [ ] Clicking works

- [ ] Header shows "Offers" link
  - [ ] Link points to `/offers`
  - [ ] Clicking works

- [ ] All existing navigation links still work
  - [ ] Rackets → /collections/racquets
  - [ ] Shoes → /collections/shoes
  - [ ] Bags → /collections/bags
  - [ ] Accessories → /collections/accessories
  - [ ] Appels → /collections/apparel

---

## ✅ Brand Cards

- [ ] Brand cards display correctly
  - [ ] One card per brand visible
  - [ ] Brand name appears
  - [ ] Product count badge shows "35 products"
  - [ ] Description text appears

- [ ] Brand card hover effects work
  - [ ] Border changes colour on hover
  - [ ] Background tints slightly
  - [ ] Transition is smooth

- [ ] Clicking brand card navigates
  - [ ] Clicking card goes to `/brands/yonex`
  - [ ] Correct page loads

---

## ✅ Offer Cards

- [ ] Offer cards display correctly (6 products)
  - [ ] Product image shows
  - [ ] Product name appears
  - [ ] Current price shows
  - [ ] Original price shows (strikethrough)
  - [ ] Brand/series label visible

- [ ] Discount badges display
  - [ ] Badge shows percentage (e.g., "13% OFF")
  - [ ] Badge positioned top-right
  - [ ] Badge colour is coral/warm (#D95D39)

- [ ] Price comparison visible
  - [ ] Current price: bold, navy colour
  - [ ] Original price: muted, strikethrough
  - [ ] "Save ₹X,XXX" text appears

- [ ] Hover effects work
  - [ ] Border enhances on hover
  - [ ] Image scales slightly (1.05x)
  - [ ] Shadow appears
  - [ ] All transitions smooth

- [ ] Clicking offer card navigates
  - [ ] Clicking card goes to product detail page
  - [ ] Correct product loads

---

## ✅ Responsive Design

### Mobile (375px – iPhone SE)

- [ ] Brand cards
  - [ ] 1 column layout
  - [ ] Text readable
  - [ ] Image displays correctly
  - [ ] No horizontal scroll

- [ ] Offer cards
  - [ ] 2 column layout
  - [ ] Product images visible
  - [ ] Text not cramped
  - [ ] Discount badges clear

- [ ] Typography
  - [ ] Headings large enough to read
  - [ ] Body text readable (14px+)
  - [ ] Labels not too small

- [ ] Navigation
  - [ ] All links clickable
  - [ ] Buttons large enough for touch

### Tablet (768px – iPad)

- [ ] Brand cards
  - [ ] 2 column layout
  - [ ] Balanced appearance
  - [ ] No excessive whitespace

- [ ]�ffer cards
  - [ ] 2–3 column layout
  - [ ] Comfortable spacing

- [ ] Typography scales nicely
- [ ] All elements fit without overflow

### Desktop (1200px+)

- [ ] Brand cards
  - [ ] 3 column layout
  - [ ] Uniform sizing
  - [ ] Proper spacing

- [ ] Offer cards
  - [ ] 3–4 column layout (or as designed)
  - [ ] Professional appearance
  - [ ] Clear visual hierarchy

- [ ] No horizontal scroll at any width
- [ ] Content centered within max-width

---

## ✅ Colour & Design

- [ ] Colours match FEATHERS palette
  - [ ] Primary navy: #162332 for buttons/links
  - [ ] Secondary navy: #111C28 for headings
  - [ ] Slate text: #475569 for body
  - [ ] Warm coral: #D95D39 for discounts

- [ ] No prohibited colours
  - [ ] Pure black (#000000) not visible
  - [ ] Pure white (#FFFFFF) background only

- [ ] Typography
  - [ ] Headings use Inter Tight
  - [ ] Body text uses Inter
  - [ ] Sentence case for headings (not ALL-CAPS)
  - [ ] Small labels use uppercase with spacing

- [ ] No prohibited design elements
  - [ ] No excessive gradients
  - [ ] No decorative graphics
  - [ ] No human photography
  - [ ] No generic marketplace styling

---

## ✅ Data Accuracy

- [ ] Brand data
  - [ ] Yonex brand shown
  - [ ] Product count: 35 (correct)
  - [ ] No hardcoded brand lists

- [ ] Offer data
  - [ ] 6 discounted products shown
  - [ ] All with compareAtPrice > price
  - [ ] Discounts: 8–13% (correct range)
  - [ ] Sorted by discount (highest first)

- [ ] Product counts dynamic
  - [ ] Reflect actual product data
  - [ ] Update if data changes

- [ ] No fabricated data
  - [ ] No fake discounts
  - [ ] No countdown timers
  - [ ] No stock warnings
  - [ ] No fake urgency

---

## ✅ Accessibility

- [ ] Semantic HTML
  - [ ] Page uses proper heading hierarchy
  - [ ] Links are `<a>` or Next Link
  - [ ] Buttons are `<button>` or semantic

- [ ] Keyboard navigation
  - [ ] Can tab through all links
  - [ ] Focus states visible
  - [ ] No keyboard traps

- [ ] Images optimized
  - [ ] All images use Next/Image
  - [ ] Proper alt text present
  - [ ] Images load efficiently

- [ ] Colour contrast
  - [ ] Text readable on backgrounds
  - [ ] Not colour-only dependent
  - [ ] Meets WCAG AA standards (at least 4.5:1 for body text)

- [ ] Mobile-friendly
  - [ ] Touch targets large enough (44px+)
  - [ ] No zoom needed to interact

---

## ✅ Performance

- [ ] Page load speed
  - [ ] `/brands` loads quickly
  - [ ] `/offers` loads quickly
  - [ ] No excessive page shifts

- [ ] Images load efficiently
  - [ ] Lazy loading works
  - [ ] Images are optimized
  - [ ] No massive file sizes

- [ ] Interactions smooth
  - [ ] Hover effects don't stutter
  - [ ] Transitions are fluid
  - [ ] No layout shifts on interaction

---

## ✅ Error Handling

- [ ] No console errors
  - [ ] Browser console clean
  - [ ] No red error messages

- [ ] No network errors
  - [ ] All images load
  - [ ] No 404s or failed requests

- [ ] Graceful degradation
  - [ ] Page works if images fail
  - [ ] Text remains readable
  - [ ] Interactive elements still work

---

## ✅ Integration with Existing Features

- [ ] Existing product filtering works
  - [ ] Can still filter by brand
  - [ ] Can still filter by price
  - [ ] Sort options available

- [ ] Existing features preserved
  - [ ] Wishlist toggle works
  - [ ] Comparison works
  - [ ] Quick view works
  - [ ] Add to bag works

- [ ] No breaking changes
  - [ ] All other routes still work
  - [ ] Home page unaffected
  - [ ] Product pages unaffected
  - [ ] Cart/checkout unaffected

---

## ✅ Code Quality

- [ ] No unused imports
- [ ] No unused variables
- [ ] No console.log statements in production code
- [ ] Proper TypeScript types
- [ ] No any types unless necessary
- [ ] Comments where needed
- [ ] Consistent code style

---

## ✅ Documentation

- [ ] README updated (if needed)
- [ ] Code comments clear and helpful
- [ ] Audit report complete
- [ ] File changes documented
- [ ] Design guide available

---

## 🎯 Final Sign-Off

- [ ] Product Manager: Content and messaging approved
- [ ] Designer: Visual design matches brand
- [ ] Developer: Code quality meets standards
- [ ] QA: All tests pass on target devices
- [ ] Ready for deployment or Stage 15

---

## 📋 Notes

**Issues found (if any):**
```
[Document any issues here and their resolution]
```

**Additional observations:**
```
[Any extra notes or recommendations]
```

**Tested on devices:**
- [ ] Chrome (desktop)
- [ ] Safari (desktop)
- [ ] Firefox (desktop)
- [ ] Safari (iOS mobile)
- [ ] Chrome (Android mobile)
- [ ] Other: _______________

---

**Verification Date:** ________________  
**Verified By:** ________________  
**Sign-off:** ________________

✅ All checks passed — Ready for Stage 15 or deployment
