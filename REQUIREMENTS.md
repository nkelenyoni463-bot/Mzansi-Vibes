ZIYAWA Website Requirements Document
Version: 1.0
Prepared for: Cursor Development
Project Type: Full-stack web application for South African club/venue discovery

1. Project Overview
ZIYAWA is a dual-sided marketplace where:

Club Owners register their venues, pay a monthly subscription (R200), and manage their public profile with alcohol menus, food menus, galleries, and venue information.

Vibe Seekers discover clubs, search/filter by location and availability, and save favorites.

The platform must be mobile-responsive, POPIA-compliant (South African data protection law), and integrate real PayFast payment processing for monthly subscriptions.

2. Tech Stack
Layer	Technology	Rationale
Frontend	Next.js 15+ (App Router) + React 19	SSR for SEO on club pages, mobile-first responsive
Styling	Tailwind CSS + shadcn/ui	Rapid development with a dark nightlife theme
Backend	Supabase (PostgreSQL + Auth + Storage + Realtime)	Real database, RLS security, built-in auth
Payments	PayFast via @rhucodes/payfast-sdk or equivalent	South Africa’s leading payment gateway, supports subscriptions
Deployment	Vercel (recommended)	Native Next.js support, global CDN

3. User Roles & Permissions
3.1 Guest (Unauthenticated)
Browse featured clubs on homepage

Search clubs by name, location, city, province

View public club profiles

View alcohol/food menus

View photo galleries

Cannot: favorite clubs, register as owner, manage profiles

3.2 Vibe Seeker (Authenticated)
Register: name, surname, email, password

Login / logout

Add/remove clubs to/from favorites (heart button)

View “My Favorites” page

Cannot: create club profiles, manage clubs

3.3 Club Owner (Authenticated + Paid Subscription)
Register: company name, location address, contacts, working hours, email, password

Pay R200/month via PayFast to activate profile

Publish profile immediately upon successful payment

Manage profile: description, social links, cover image, capacity, dress code

Add/edit alcohol categories with prices

Add/edit food menu items (if available)

Upload gallery photos

If payment fails: profile is canceled/hidden until payment resumes

3.4 Admin (Site Owner)
View/manage all clubs (approve, suspend, delete)

View/manage all users (vibe seekers and owners)

View/manage payments and subscription status

Dashboard with key metrics

4. Functional Requirements
4.1 Public Discovery (Guests & All Users)
ID	Requirement
D-01	Homepage displays “Featured Clubs” section (admin-selected or paid-promoted)
D-02	Search bar allows searching by club name (text input)
D-03	Filters: “Open Now” toggle, City (text/dropdown), Province (dropdown: Eastern Cape, Free State, Gauteng, KwaZulu-Natal, Limpopo, Mpumalanga, Northern Cape, North West, Western Cape)
D-04	Search results show: club name, cover image, location, rating (future), “Open Now” indicator
D-05	Club public profile shows: cover image, gallery, description, address, contact, working hours, capacity, dress code, social links, alcohol categories + prices, food menu
D-06	Mobile-responsive design throughout

4.2 Vibe Seeker Accounts
ID	Requirement
V-01	Register with: name, surname, email, password
V-02	Email validation + password strength requirement
V-03	Login via email/password
V-04	“My Favorites” page lists all favorited clubs
V-05	Heart button on club cards and profiles (toggle favorite)
V-06	Favorites persist across sessions

4.3 Club Owner Accounts
ID	Requirement
O-01	Registration includes: company name, location address, contacts (phone/email), working hours, account email, password
O-02	After registration, owner is prompted to pay R200/month subscription
O-03	Payment via PayFast (subscription/recurring billing)
O-04	Profile publishes immediately upon successful payment
O-05	Owner dashboard allows: edit profile info, manage alcohol categories + prices, manage food menu, upload gallery images, update working hours
O-06	If payment fails or subscription lapses: profile is canceled (hidden from public)
O-07	Owner can view payment history and subscription status
O-08	Owner can cancel subscription (profile deactivates at end of billing period)

4.4 Admin Dashboard
ID	Requirement
A-01	View all registered clubs (with subscription status, payment history)
A-02	Suspend/reactivate clubs manually
A-03	Delete clubs/users (with confirmation)
A-04	View all vibe seeker accounts
A-05	View/manage payments: filter by status, date, club
A-06	Feature/unfeature clubs on homepage
A-07	Key metrics: total clubs, active subscriptions, total users, monthly revenue

4.5 Payment & Subscription Logic
ID	Requirement
P-01	Subscription: R200/month recurring
P-02	PayFast ITN (Instant Transaction Notification) webhook validates payment
P-03	On successful payment: activate club profile, set subscription status = active
P-04	On failed payment: mark subscription as lapsed, hide profile from public view
P-05	Grace period optional (recommend 3–7 days before deactivation)
P-06	Owner notified via email on payment success/failure

5. Database Schema (Supabase / PostgreSQL)
Tables Overview
Table	Purpose
profiles	Extends Supabase Auth users (role: vibe_seeker, club_owner, admin)
clubs	Club/venue records (owner_id FK, profile data, status)
subscriptions	PayFast subscription records (club_id FK, status, next_billing_date, payfast_token)
payments	Payment transaction history (club_id FK, amount, status, payfast_reference)
alcohol_categories	Club FK, category name, price (e.g., “Beer”, “Spirits”)
food_menu_items	Club FK, item name, description, price
club_gallery	Club FK, image_url, caption, sort_order
favorites	User FK, Club FK (composite unique)

Key Columns
clubs

id (UUID)

owner_id (UUID, FK → auth.users)

company_name

description

address

city

province (enum: 9 SA provinces)

phone

email

working_hours (JSON: { mon: “...”, tue: “...” })

capacity (int)

dress_code (text)

cover_image_url

social_links (JSON: { instagram, facebook, tiktok })

status (enum: pending_payment, active, suspended, canceled)

created_at, updated_at

subscriptions

id (UUID)

club_id (FK)

payfast_token (text)

status (enum: active, paused, canceled, lapsed)

amount (R200.00)

next_billing_date (date)

created_at, updated_at

payments

id (UUID)

club_id (FK)

payfast_reference (text, unique)

amount (decimal)

status (enum: pending, complete, failed, refunded)

payment_date

raw_itn_data (JSONB)

6. User Interface Requirements
6.1 Branding
Theme: Vibes / grooves / nightlife aesthetic

Color palette: Dark backgrounds (charcoal/black), Champagne gold accents (#F7E7CE or similar), White text

Logo: Champagne glass icon/wordmark (to be designed/provided)

Typography: Modern sans-serif (e.g., Inter, Montserrat)

6.2 Key Pages
Page	Description
Homepage	Hero search bar, Featured Clubs carousel/grid, filters, footer
Search Results	Grid of club cards with cover image, name, location, “Open Now” badge, heart icon
Club Profile (Public)	Cover image, gallery, info panel, description, address, contact, working hours, menus, favorites
Vibe Seeker Registration	Name, surname, email, password
Club Owner Registration	Company info + account credentials, then redirect to PayFast
My Favorites	List of favorited clubs (requires login)
Owner Dashboard	Tabs: Profile, Alcohol Menu, Food Menu, Gallery, Subscription/Billing
Admin Dashboard	Tabs: Clubs, Users, Payments, Featured Management, Metrics

6.3 Responsive Design
Mobile-first breakpoints (sm, md, lg, xl)

Touch-friendly heart buttons

Hamburger menu on mobile

Gallery swipe on mobile

7. POPIA Compliance (South Africa)
ZIYAWA collects personal information (names, email, payment data). The following POPIA requirements must be implemented:

Requirement	Implementation
Consent	Registration forms include checkbox: “I consent to ZIYAWA processing my personal information for account and platform purposes.”
Purpose specification	Privacy Policy page explaining what data is collected and why
Security safeguards	Supabase RLS enabled on ALL tables; passwords hashed by Supabase Auth; HTTPS enforced
Breach notification	Admin dashboard includes breach notification workflow (manual for v1)
Data subject rights	Users can request account deletion via email/support
Information Officer	Contact details displayed in Privacy Policy

8. API / Backend Endpoints (Supabase + Next.js API Routes)
Endpoint	Method	Purpose
/api/payfast/initiate	POST	Generate PayFast payment URL for subscription
/api/payfast/notify	POST	ITN webhook — validate and update subscription status
/api/payfast/cancel	POST	Cancel subscription
/api/clubs/search	GET	Search clubs with filters (name, city, province, open_now)
/api/clubs/[id]	GET	Public club profile data
/api/clubs/[id]/favorite	POST/DELETE	Toggle favorite (auth required)
/api/owner/club	PUT	Update club profile
/api/owner/alcohol	POST/PUT/DELETE	Manage alcohol categories
/api/owner/food	POST/PUT/DELETE	Manage food menu
/api/owner/gallery	POST/DELETE	Upload/delete gallery images
/api/admin/clubs	GET/PUT/DELETE	Admin club management
/api/admin/users	GET/DELETE	Admin user management
/api/admin/payments	GET	Admin payment history

9. Non-Functional Requirements
Category	Requirement
Performance	Page load < 3s on 3G; images lazy-loaded; Supabase indexes on search fields
Security	RLS on all tables; PayFast ITN signature validation; HTTPS only
Scalability	Supabase handles connection pooling; Vercel edge functions for API
Accessibility	WCAG 2.1 AA basics: alt text, keyboard navigation, color contrast
SEO	Server-rendered club pages with meta tags (name, location, description)
Uptime	Supabase + Vercel SLA (99.9%+)

10. Out of Scope (v1)
Club ratings/reviews

User-generated events calendar

In-app chat/messaging

Native mobile apps

Multi-language support

Push notifications (email only for v1)
