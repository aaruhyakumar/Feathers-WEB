# Stage 14: Brands & Offers — Visual Design Guide

## Colour Palette

```
Primary Navy         #162332   ████ Used for buttons, links, primary elements
Secondary Navy       #111C28   ████ Used for headings, strong text
Slate Text           #475569   ████ Used for body copy, descriptions
Warm Coral (NEW)     #D95D39   ████ Used for discount badges
Soft Background      #F8F9FA   ████ Used for card hover states
Subtle Border        #000000/10 ░░░░ Used for card borders
Strong Border        #000000/25 ░░░░ Used for hover border enhancement
```

## Typography Hierarchy

### Headings (Inter Tight)

```
Page Title (H1)
  font-size: 32px (mobile) → 44px (tablet) → 52px (desktop)
  font-weight: 700
  tracking: -0.03em
  Example: "Badminton brands"

Section Title (H2)
  font-size: 20px (mobile) → 24px (desktop)
  font-weight: 600
  Example: "Premium equipment for serious players"

Card Title (H3)
  font-size: 16px (mobile) → 20px (desktop)
  font-weight: 600
  Example: Brand name on cards
```

### Body Text (Inter)

```
Description/Copy
  font-size: 14-16px
  font-weight: 400
  line-height: 1.6 (relaxed)
  color: #475569 (secondary text)
  Example: "Explore premium badminton equipment..."

Labels
  font-size: 10-12px
  font-weight: 600
  uppercase
  letter-spacing: 0.05-0.12em
  Example: "YONEX · ASTROX" (product metadata)

Badge
  font-size: 11-13px
  font-weight: 600
  Example: "35 products" (product count)
```

## Component Layout Grid

### Desktop (1024px+)

#### Brand Cards
```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐             │
│  │          │    │          │    │          │             │
│  │  Brand   │    │  Brand   │    │  Brand   │             │
│  │  Logo    │    │  Logo    │    │  Logo    │  ← 3 cols   │
│  │          │    │          │    │          │             │
│  ├──────────┤    ├──────────┤    ├──────────┤             │
│  │ Brand    │    │ Brand    │    │ Brand    │             │
│  │ Name     │    │ Name     │    │ Name     │             │
│  │          │    │          │    │          │             │
│  │ Descript │    │ Descript │    │ Descript │             │
│  │          │    │          │    │          │             │
│  ├──────────┤    ├──────────┤    ├──────────┤             │
│  │ 35       │    │ 8        │    │ 2        │             │
│  │ products │    │ products │    │ products │             │
│  └──────────┘    └──────────┘    └──────────┘             │
│                                                             │
│  Gap: 32px between columns                                 │
│  Padding: 48px (p-12) inside each card                     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

#### Product Cards (Offers Page)
```
┌─────────────────────────────────────────────────────────────┐
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐           │
│  │        │  │  13%   │  │        │  │        │           │
│  │        │  │  OFF   │  │        │  │        │           │
│  │Product │  ├────────┤  │Product │  │Product │  ← 4 cols │
│  │ Image  │  │ Image  │  │ Image  │  │ Image  │           │
│  │        │  │        │  │        │  │        │           │
│  ├────────┤  ├────────┤  ├────────┤  ├────────┤           │
│  │ YONEX  │  │ YONEX  │  │ YONEX  │  │ YONEX  │           │
│  │ ASTROX │  │ NANOFL │  │ POWER  │  │ POWER  │           │
│  │        │  │        │  │ CUSHIO │  │ CUSHIO │           │
│  │ Astrox │  │ Nanofla│  │ Power  │  │ Power  │           │
│  │ 100 ZZ │  │ 1000 Z │  │ Cushio │  │ Cushio │           │
│  │        │  │        │  │ 65Z3   │  │ Aerus  │           │
│  │₹18,990 │  │₹18,490 │  │₹11,490 │  │₹12,990 │           │
│  │₹21,500 │  │₹20,800 │  │₹12,990 │  │₹14,490 │           │
│  │        │  │        │  │        │  │        │           │
│  │Save    │  │Save    │  │Save    │  │Save    │           │
│  │₹2,510  │  │₹2,310  │  │₹1,500  │  │₹1,500  │           │
│  └────────┘  └────────┘  └────────┘  └────────┘           │
│  Gap: 20px between columns                                 │
│  Card padding: 16-20px (p-4-5)                             │
└─────────────────────────────────────────────────────────────┘
```

### Tablet (640–1024px)

```
Brand Cards: 2 columns (instead of 3)
Product Cards: 2–3 columns (instead of 4)
Padding reduced: p-6 lg:p-10
Gap reduced: gap-4 sm:gap-5
```

### Mobile (< 640px)

```
Brand Cards: 1 column (stack vertically)
Product Cards: 2 columns (dual grid)
Padding: p-3.5 (minimal side padding)
Gap: gap-4 (compact)
Text: Smaller font sizes, single-line headings
Images: Optimized for mobile bandwidth
```

## Interactive States

### Brand Card Hover
```
Before:              After (Hover):
┌──────────────┐    ┌──────────────┐
│ Brand Name   │    │ Brand Name   │  ← Colour stays same
│              │    │              │
│ YONEX        │    │ YONEX        │  ← Border colour changes
│ 35 products  │    │ 35 products  │
└──────────────┘    └──────────────┘
   border:            border:
   #000/10            #000/25
   bg: white          bg: #F8F9FA

   Transition: 300ms cubic-bezier(0.22, 1, 0.36, 1)
```

### Offer Card Hover
```
Before:              After (Hover):
┌──────────────┐    ┌──────────────┐
│   Product    │    │   Product    │
│   Image      │    │   Image × 1.05│  ← Scale up
│              │    │   (zoomed)   │
│ ₹18,990      │    │ ₹18,990      │
│ ₹21,500      │    │ ₹21,500      │
└──────────────┘    └──────────────┘

   border: #000/10       border: #000/25
   shadow: subtle        shadow: strong
   image: scale(1)       image: scale(1.05)
   
   Transitions:
   - Border: 300ms
   - Shadow: 300ms
   - Image: 300ms cubic-bezier(0.22, 1, 0.36, 1)
```

### Discount Badge
```
Top-Right Corner:   
┌──────────────┐
│ ┌──────────┐ │
│ │  13%     │ │  Background: #D95D39
│ │  OFF     │ │  Text: white, bold
│ └──────────┘ │  Rounded: rounded-full
│              │  Padding: px-3 py-1.5
│   Product    │
│   Image      │
│              │
└──────────────┘
```

## Responsive Typography

```
Breakpoint Scaling (Clamp Formula)
────────────────────────────────────

Page Title:   clamp(2rem, 5vw, 3.25rem)
              • 32px minimum (mobile)
              • 5% of viewport width (fluid)
              • 52px maximum (desktop)

Body Text:    clamp(0.875rem, 2vw, 1rem)
              • 14px minimum
              • 2% of viewport width (fluid)
              • 16px maximum

This ensures smooth scaling across ALL device sizes
without discrete media query jumps.
```

## Spacing & Gaps

```
Container Padding (Responsive):
  Mobile:  px-3.5 (14px)
  Tablet:  sm:px-6 (24px)
  Desktop: lg:px-10 (40px)

Grid Gaps (Responsive):
  Mobile:  gap-4 (16px)
  Tablet:  sm:gap-5 (20px)
  Desktop: (same 20px)

Card Padding:
  Brand Cards:   p-8 sm:p-10 lg:p-12 (32px → 48px)
  Offer Cards:   p-4 sm:p-5 (16px → 20px)

Vertical Sections:
  Hero Section:  mb-12 lg:mb-16
  Content:       pt-12 (after divider)
  Gaps Between:  gap-6 sm:gap-8
```

## Borders & Shadows

```
Subtle Border:          Strong Border (Hover):
border: 1px solid       border: 1px solid
#000000 / 10%           #000000 / 25%
(very light grey)       (medium grey)

Subtle Shadow:          Strong Shadow (Hover):
shadow-none             shadow-lg
(no shadow)             (0_20px_48px_rgba...)

Rounded Corners:
- Cards: rounded-2xl (16px)
- Buttons: rounded-full (999px)
- Logo containers: rounded-lg (8px)
```

## Hero Section

```
Page Title Zone (centered)
────────────────────────────────────
  Headline (H1)       Large, bold, centered
  Subheading (p)      Muted text, max-width-2xl
  
  Spacing:
  • Above: pt-12 lg:pt-16
  • Below: mb-12 lg:mb-16
  • Between: space-y-4

Optional Accent Badge (top)
  bg-[#D95D39]/10 (tinted background)
  border-[#D95D39]/20
  text-[#D95D39] (warm coral text)
  Example: "Limited-time savings"
```

## Empty State

```
┌─────────────────────────────────────┐
│                                     │
│           ✓ Icon/Check              │  Optional icon
│                                     │
│    "No products found"              │  Heading
│                                     │
│    Try adjusting your filters       │  Description
│    to find the right equipment.     │  (muted, secondary text)
│                                     │
│         [Clear filters]             │  CTA button
│                                     │
│  Bordered container:                │  
│  border: 1px solid #000/15          │  
│  bg: #F8F9FA (soft background)      │  
│  Padding: p-10 sm:p-14              │  
│  Rounded: rounded-xl                │  
└─────────────────────────────────────┘
```

## Page Structure (Template)

```
HTML Structure:
──────────────

<div data-theme="light">
  
  <!-- Top padding for fixed header -->
  <div class="pt-[96px]">
    
    <!-- Main Container -->
    <div class="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10">
      
      <!-- Hero Section -->
      <section class="text-center space-y-4 mb-12 lg:mb-16">
        <h1>Page Title</h1>
        <p>Subheading</p>
      </section>
      
      <!-- Main Content Grid -->
      <section class="grid grid-cols-1 ... gap-4 sm:gap-5">
        <!-- Cards render here -->
      </section>
      
      <!-- Optional Additional Section -->
      <section class="border-t border-black/10 pt-12">
        <!-- Secondary content -->
      </section>
      
    </div>
    
  </div>
  
</div>

Max Width: 1580px (max-w-[1580px])
Theme: data-theme="light" (for consistency)
Background: bg-white
Padding Top: 96px (pt-[96px]) for fixed header clearance
```

## Accessibility Features

```
Semantic HTML:
  ✓ <section> for page sections
  ✓ <h1>, <h2>, <h3> for headings
  ✓ <nav> for breadcrumbs
  ✓ <article> for product cards
  ✓ <button> for interactive elements

Link Components:
  ✓ TransitionLink for internal navigation
  ✓ Proper href attributes
  ✓ Clear link text (not "click here")

Images:
  ✓ Next/Image with width/height
  ✓ Descriptive alt text
  ✓ Lazy loading
  ✓ Responsive sizes

Keyboard Navigation:
  ✓ All interactive elements tabbable
  ✓ Focus states visible
  ✓ Proper ARIA labels where needed

Colour Contrast:
  ✓ Text meets WCAG AA standards
  ✓ Not colour-only dependent
  ✓ 3:1 minimum contrast ratio
```

---

**End of Visual Design Guide**

For detailed implementation, see component source files:
- `src/components/BrandCard.tsx`
- `src/components/OfferCard.tsx`
- `src/app/brands/page.tsx`
- `src/app/offers/page.tsx`
