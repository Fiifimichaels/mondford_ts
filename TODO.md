# Task Implementation TODO

## Completed Tasks

- [x] Plan analysis and user approval obtained
- [x] Update index.html with SEO meta tags and favicon reference
- [x] Update favicon.svg to use brand colors (matching logo)
- [x] Update HeroSection.tsx payment-first booking flow
- [x] Consolidate sidebar (2 items → 1) - Remove "Plans", keep "Subscription Plans"
- [x] Fix seeding not working - Auto-seed subscription plans when needed

## Implementation Details

### 1. index.html SEO Updates - ✅ COMPLETED

- ✅ Updated title to professional format
- ✅ Added meta description, keywords
- ✅ Added Open Graph tags
- ✅ Added Twitter Card tags
- ✅ Added canonical URL
- ✅ Added robots meta
- ✅ Added structured data (LocalBusiness + TransportationService)

### 2. favicon.svg Update - ✅ COMPLETED

- ✅ Updated to use brand green color (#008f37)
- ✅ Simple bus icon design with white accents
- ✅ Proper 32x32 size

### 3. Payment Flow Update (HeroSection.tsx) - ✅ COMPLETED

- ✅ Removed fallback that confirms booking without payment
- ✅ Store temporary booking data in sessionStorage before payment
- ✅ Only save to Firestore after successful payment callback
- ✅ Added proper error handling for failed/cancelled payments
- ✅ Maintained legacy support for old format bookings

### 4. Sidebar Consolidation - ✅ COMPLETED

- ✅ Removed "Plans" (subscriptionPlans route) from sidebar
- ✅ Changed "Sub-Plans" label to "Subscription Plans" in sidebar
- ✅ Single menu item now handles both plans and sub-plans

### 5. Seeding Fix - ✅ COMPLETED

- ✅ Auto-seed subscription_plans if not exist when seeding sub_plans
- ✅ Clear error messages with better guidance
- ✅ Handle async state updates properly
- ✅ Fixed TypeScript type issues (err: unknown)



in the main system drivers page, add email and password so that drivers will get their own portal. they driver also receives email and sms message of their login details and link to their portal longin page. in the drivers portal, they see organizations and their(organization) employees list assigned to, bus details assigned to and QR Code. on the qr code page, driver select the current date and generate a qr code for the assigned organization employees to scan to mark attendance. it must indicate attendace marked successfully and auto generate new code for another employee boarding the bus. a qr code cannot be scanned more than one. when attendance is marked, organization admin will also see from their dashboard and attendance report. in the organization employee portal, attendance page, there should be a qr code scanner to scan qr code from the driver's device(portal). one account cannot scan twice when marked. install all the neccessary dependencies to make this feature work correctly