# AI-Assisted Hotel Booking and Management System

> **FYP 2 — 242UT24491 Ong Chun Xiang**  
> Trimester Feb/Mar 2026 | Supervisor: Dr. Tay Siok Wah

A full-stack web application for SME hotels featuring AI-powered dynamic pricing (LSTM) and a hybrid room recommendation engine. Built with React 19 + Vite (frontend) and Django 4.2 + Django REST Framework (backend).

---

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation & Setup](#installation--setup)
  - [1. Backend Setup (Django)](#1-backend-setup-django)
  - [2. Frontend Setup (React)](#2-frontend-setup-react)
- [Running the System](#running-the-system)
- [Testing on a Phone or Another Device (Same Wi-Fi)](#testing-on-a-phone-or-another-device-same-wi-fi)
- [Default User Accounts](#default-user-accounts)
- [User Roles & Access](#user-roles--access)
- [AI Modules](#ai-modules)
- [API Endpoints](#api-endpoints)
- [Environment Variables](#environment-variables)
- [Known Issues](#known-issues)

---

## Project Overview

The AI-Assisted Hotel Booking and Management System addresses three key problems faced by SME hotels:

1. **Operational inefficiency** — solved by an integrated Property Management System (PMS) with a real-time analytics dashboard
2. **Revenue loss from static pricing** — solved by an LSTM-based dynamic pricing module with Human-in-the-Loop approval
3. **OTA dependency** — solved by a commission-free direct booking portal with a hybrid AI recommendation engine

The system supports three user roles: **Guest**, **Staff**, and **Administrator**.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | React + Vite | React 19.2, Vite 8 |
| Payment UI | @stripe/react-stripe-js | 6.2 |
| Backend | Django | 4.2.8 |
| REST API | Django REST Framework | 3.17.1 |
| CORS | django-cors-headers | 4.9.0 |
| Env config | python-decouple | 3.8 |
| Database | SQLite3 | (built-in) |
| AI — Pricing | LSTM (NumPy from scratch) | NumPy 1.23.5 |
| AI — Recommendations | Hybrid CF + CBF (cosine similarity) | SciPy 1.9.3 |
| Payment | Stripe API | — |
| Image processing | Pillow | 12.2.0 |
| Email | Gmail SMTP | — |

---

## Project Structure

```
FYP/
├── backend/
│   ├── backend/                  # Django project settings
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── .env                  # Environment variables (see below)
│   ├── hotels/                   # Main Django app
│   │   ├── models.py             # User, RoomType, Room, Booking, Review, Amenity, DynamicPricingRule
│   │   ├── views.py              # All API views (40+ endpoints)
│   │   ├── urls.py               # URL routing
│   │   ├── serializers.py        # DRF serializers
│   │   ├── ai_logic.py           # LSTM pricing + Hybrid recommendation engine
│   │   ├── lstm_weights.npz      # Trained LSTM model weights
│   │   ├── emails.py             # Email notification templates
│   │   ├── scheduler.py          # Background task scheduler
│   │   └── management/
│   │       └── commands/
│   │           └── seed_booking_history.py  # Command to seed sample data
│   ├── media/                    # Uploaded room images
│   ├── db.sqlite3                # SQLite database
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx               # Main application component
│   │   ├── App.css               # Global styles
│   │   ├── main.jsx              # Entry point
│   │   ├── components/
│   │   │   ├── AmenityPicker.jsx
│   │   │   ├── BookingConfirmationPage.jsx
│   │   │   ├── CheckoutForm.jsx
│   │   │   ├── DarkModeStyles.jsx
│   │   │   ├── MonthlyRevenueChart.jsx
│   │   │   ├── ReviewForm.jsx
│   │   │   ├── StarRating.jsx
│   │   │   ├── SkeletonCard.jsx
│   │   │   └── Toast.jsx
│   │   └── SmartStay_UI_Redesign.jsx
│   ├── dist/                     # Production build output
│   ├── .env                      # Frontend environment variables (see below)
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── AI_logic.txt                  # AI module documentation notes
└── README.md
```

---

## Prerequisites

Make sure you have the following installed:

- **Python** 3.10 or higher
- **Node.js** 18 or higher and **npm**
- **pip** (Python package manager)
- A **Stripe account** (test mode keys are sufficient)
- A **Gmail account** with App Password enabled (for email notifications)

---

## Installation & Setup

### 1. Backend Setup (Django)

**Step 1 — Navigate to the backend folder:**

```bash
cd backend
```

**Step 2 — Create and activate a virtual environment:**

```bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS / Linux
source venv/bin/activate
```

**Step 3 — Install Python dependencies:**

```bash
pip install -r requirements.txt
```

**Step 4 — Configure environment variables:**

Edit the existing `.env` file inside `backend/backend/`:

```env
SECRET_KEY=your-django-secret-key-here
DEBUG=True
ALLOWED_HOSTS=127.0.0.1,localhost
FRONTEND_BASE_URL=http://127.0.0.1:5173
CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173,http://localhost:5173
STRIPE_PUBLIC_KEY=pk_test_your_stripe_publishable_key
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
EMAIL_HOST_USER=your-gmail@gmail.com
EMAIL_HOST_PASSWORD=your-gmail-app-password
```

> ⚠️ **Never commit your real `.env` file to version control.**

`FRONTEND_BASE_URL` is what gets used when building the password-reset link sent by email — it must point at wherever the frontend is actually being loaded from. `CORS_ALLOWED_ORIGINS` must include every origin the frontend will be served from, or the browser will block API requests. The values above are correct for testing on the same computer; see [Testing on a Phone or Another Device](#testing-on-a-phone-or-another-device-same-wi-fi) if you need to reach the app from a phone.

**Step 5 — Apply database migrations:**

```bash
python manage.py makemigrations
python manage.py migrate
```

**Step 6 — Create an Administrator account:**

```bash
python manage.py createsuperuser
```

Follow the prompts to set a username, email, and password.

**Step 7 — (Optional) Seed sample booking history for AI pricing:**

```bash
python manage.py seed_booking_history
```

This populates 90 days of historical occupancy data so the LSTM model has enough data to generate pricing recommendations.

**Step 8 — Start the Django development server:**

```bash
python manage.py runserver 0.0.0.0:8000
```

Binding to `0.0.0.0` (rather than plain `runserver`, which defaults to `127.0.0.1` only) makes the backend reachable from other devices on the same network, such as a phone. It behaves identically to plain `runserver` for same-computer use, so there's no downside to always starting it this way.

The backend runs at `http://localhost:8000`

---

### 2. Frontend Setup (React)

Open a **new terminal window**:

**Step 1 — Navigate to the frontend folder:**

```bash
cd frontend
```

**Step 2 — Install Node dependencies:**

```bash
npm install
```

**Step 3 — Create a `.env` file** in the `frontend/` folder (it isn't created automatically):

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

This tells the React app where to send its API requests. It must match how you started the backend — see [Testing on a Phone or Another Device](#testing-on-a-phone-or-another-device-same-wi-fi) if testing from a phone.

**Step 4 — Start the React development server:**

```bash
npm run dev
```

Vite will print two URLs:

```
➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

`Local` is for browsing on the same computer. `Network` is for other devices on the same Wi-Fi — see below.

---

## Running the System

Once both servers are running, open your browser and go to:

```
http://localhost:5173
```

> ⚠️ **Both servers must be running simultaneously.**  
> Backend: `http://localhost:8000`  
> Frontend: `http://localhost:5173`

---

## Testing on a Phone or Another Device (Same Wi-Fi)

`127.0.0.1` and `localhost` always refer to "this device" — a phone trying to open `http://127.0.0.1:5173` is looking for a server running on the phone itself, not your computer. To test from a phone, both the link and every API call need to use your computer's actual network IP instead.

**Step 1 — Find your computer's LAN IP.**

```bash
# Windows
ipconfig

# macOS / Linux
ifconfig
```

Look for the IPv4 address on your active Wi-Fi/Ethernet adapter (e.g. `192.168.0.107`). It will be different on different networks, so you may need to repeat this step if you switch Wi-Fi.

**Step 2 — Update `backend/backend/.env`,** adding your IP alongside the existing `127.0.0.1`/`localhost` entries (keeping both means same-computer testing keeps working too):

```env
ALLOWED_HOSTS=127.0.0.1,localhost,192.168.0.107
FRONTEND_BASE_URL=http://192.168.0.107:5173
CORS_ALLOWED_ORIGINS=http://127.0.0.1:5173,http://localhost:5173,http://192.168.0.107:5173
```

**Step 3 — Update `frontend/.env`:**

```env
VITE_API_BASE_URL=http://192.168.0.107:8000
```

**Step 4 — Restart both servers** so they pick up the new `.env` values (`Ctrl+C` then re-run each command from [Running the System](#running-the-system)).

**Step 5 — On your phone,** make sure it's connected to the **same Wi-Fi network** as your computer, then open the `Network` URL Vite printed (e.g. `http://192.168.0.107:5173`).

This also means a freshly sent password-reset email will now link to your LAN IP instead of `127.0.0.1`, so it will open correctly on the phone that requested it. A reset email sent before this change still has the old link baked in — request a new one to test.

> ⚠️ This only works while phone and computer share the same router. Switching either device to a different Wi-Fi or mobile data breaks the connection, and a new Wi-Fi network will likely assign your computer a different IP, requiring Steps 1–4 to be repeated.

---

## Default User Accounts

| Role | How to Create | Flag |
|------|--------------|------|
| Guest | Self-register on the homepage | — |
| Staff | Admin creates via Admin Dashboard → Staff Management | `is_staff = True` |
| Administrator | `python manage.py createsuperuser` | `is_superuser = True` |

---

## User Roles & Access

### Guest
- Search available rooms by check-in/check-out date and guest count
- Filter rooms by price range with Quick Presets (Budget / Mid-Range / Luxury)
- View room details, amenities, and AI-adjusted pricing
- Make bookings with Stripe payment processing
- View, modify, and cancel bookings in My Bookings
- Submit star ratings and written reviews for completed stays
- View AI-powered "Recommended for You" room suggestions on homepage
- Forgot password / reset password via email
- Submit general feedback

### Staff
- View and search all bookings in the Front Desk module
- Process guest check-in and check-out
- Monitor and update live room status (Available / Occupied / Dirty / Maintenance)

### Administrator
All Staff permissions plus:
- **Analytics** — KPIs (total revenue, bookings, occupancy), monthly revenue chart, export bookings CSV, export revenue CSV
- **AI Dynamic Pricing** — Trigger LSTM repricing, review 7-day forecast, approve or reject recommendations
- **Room Management** — Create, edit, delete rooms with multi-image gallery upload
- **All Bookings** — View and update status of all bookings system-wide
- **Review Moderation** — View and delete guest reviews
- **Staff Management** — Create, edit, delete staff accounts
- **Amenity Management** — Create and delete amenities
- **Feedback Inbox** — View all guest-submitted feedback

---

## AI Modules

### LSTM Dynamic Pricing Module

Located in `hotels/ai_logic.py`. Weights stored in `hotels/lstm_weights.npz`.

**Pipeline:**
1. Retrieves daily occupancy rates from the last 90 days (Booking + Room tables)
2. Computes temporal features: day of week, month of year, booking lead time
3. Scales all features to [0,1] using MinMaxScaler
4. Reshapes into 30-day sliding windows for LSTM inference
5. Outputs price multiplier predictions for the next 7 days
6. Administrator reviews and approves/rejects via the AI Dynamic Pricing Panel (Human-in-the-Loop)

**Trigger endpoint:** `POST /api/admin/trigger-repricing/`

### Hybrid Recommendation Engine

Located in `hotels/ai_logic.py`.

**Formula:**
```
Hybrid Score = 0.6 × CBF Similarity Score + 0.4 × CF Collaborative Score
```

- **CBF** — Cosine similarity on room feature vectors (room type, amenities, view, bed type, capacity)
- **CF** — User-user cosine similarity based on review ratings (skipped if < 2 reviews)
- Returns top 3 rooms as "Recommended for You"

**Trigger endpoint:** `GET /api/rooms/recommended/`

---

## API Endpoints

All endpoints return JSON. Protected endpoints require `Authorization: Token <token>` header.

| Group | Endpoint | Method | Access |
|-------|----------|--------|--------|
| Auth | `POST /api/register/` | POST | Public |
| Auth | `POST /api/login/` | POST | Public |
| Auth | `POST /api/forgot-password/` | POST | Public |
| Auth | `POST /api/reset-password/<uid>/<token>/` | POST | Public |
| Auth | `GET/PUT /api/profile/` | GET, PUT | Authenticated |
| Rooms | `GET /api/rooms/available/` | GET | Public |
| Rooms | `GET /api/rooms/recommended/` | GET | Guest |
| Rooms | `GET /api/rooms/<id>/reviews/` | GET | Public |
| Rooms | `GET /api/rooms/<id>/availability/` | GET | Public |
| Rooms | `GET /api/rooms/<id>/price-history/` | GET | Public |
| Rooms | `GET /api/rooms/<id>/images/` | GET | Public |
| Rooms | `POST /api/rooms/<id>/images/upload/` | POST | Admin |
| Rooms | `DELETE /api/room-images/<image_id>/delete/` | DELETE | Admin |
| Bookings | `POST /api/bookings/create/` | POST | Guest |
| Bookings | `GET /api/my-bookings/` | GET | Guest |
| Bookings | `POST /api/bookings/<id>/cancel/` | POST | Guest |
| Bookings | `POST /api/bookings/<id>/modify/` | POST | Guest |
| Payment | `POST /api/create-payment-intent/` | POST | Guest |
| Payment | `POST /api/bookings/confirm/` | POST | Guest |
| Payment | `POST /api/webhook/stripe/` | POST | Stripe (server-to-server) |
| Reviews | `POST /api/reviews/create/` | POST | Guest |
| Feedback | `POST /api/feedback/` | POST | Public |
| Feedback | `GET /api/feedback/all/` | GET | Admin |
| Stats | `GET /api/hotel-stats/` | GET | Public |
| Admin Bookings | `GET /api/admin/bookings/` | GET | Admin |
| Admin Bookings | `PUT /api/admin/bookings/<id>/status/` | PUT | Admin/Staff |
| Admin Analytics | `GET /api/admin/analytics/` | GET | Admin |
| Admin Analytics | `GET /api/admin/export/bookings/` | GET | Admin |
| Admin Analytics | `GET /api/admin/export/revenue/` | GET | Admin |
| Admin Rooms | `GET /api/admin/rooms/` | GET | Admin |
| Admin Rooms | `GET /api/admin/room-status-summary/` | GET | Admin |
| Admin Rooms | `POST /api/admin/create-room/` | POST | Admin |
| Admin Rooms | `PUT /api/admin/edit-room/<id>/` | PUT | Admin |
| Admin Rooms | `DELETE /api/admin/delete-room/<id>/` | DELETE | Admin |
| Admin Rooms | `PUT /api/admin/rooms/<id>/status/` | PUT | Admin/Staff |
| Admin Reviews | `GET /api/admin/reviews/` | GET | Admin |
| Admin Reviews | `DELETE /api/admin/reviews/<id>/delete/` | DELETE | Admin |
| Admin Staff | `POST /api/admin/create-staff/` | POST | Admin |
| Admin Staff | `GET /api/admin/staff/` | GET | Admin |
| Admin Staff | `PUT /api/admin/staff/<id>/edit/` | PUT | Admin |
| Admin Staff | `DELETE /api/admin/staff/<id>/delete/` | DELETE | Admin |
| Admin Amenities | `GET /api/admin/amenities/` | GET | Admin |
| Admin Amenities | `POST /api/admin/amenities/create/` | POST | Admin |
| Admin Amenities | `DELETE /api/admin/amenities/<id>/delete/` | DELETE | Admin |
| Admin AI | `GET /api/admin/ai-pricing-status/` | GET | Admin |
| Admin AI | `POST /api/admin/trigger-repricing/` | POST | Admin |

---

## Environment Variables

### Backend — `backend/backend/.env`

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | Django secret key |
| `DEBUG` | `True` for development, `False` for production |
| `ALLOWED_HOSTS` | Comma-separated list of hosts Django will accept requests for. Must include every IP/domain the app is accessed from |
| `FRONTEND_BASE_URL` | Base URL used when building the password-reset link sent by email. Must point at wherever the frontend is currently being served from |
| `CORS_ALLOWED_ORIGINS` | Comma-separated list of origins allowed to call the API from a browser. Must include every URL the frontend is loaded from, or requests will be blocked by CORS |
| `STRIPE_PUBLIC_KEY` | Stripe publishable key (`pk_test_...`) |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (`whsec_...`) |
| `EMAIL_HOST_USER` | Gmail address for sending notifications |
| `EMAIL_HOST_PASSWORD` | Gmail App Password (not your regular password) |

### Frontend — `frontend/.env`

| Variable | Description |
|----------|-------------|
| `VITE_API_BASE_URL` | Base URL the React app uses for every API call. Must match the address the backend is actually reachable at — `127.0.0.1` if testing on the same computer, or the computer's LAN IP if testing from another device |

This file is not created automatically — create it manually inside `frontend/` (see [Frontend Setup](#2-frontend-setup-react)).

---

## Known Issues

- **LSTM cold start** — The LSTM model requires at least 30 days of booking history. Run `python manage.py seed_booking_history` on a fresh installation before using the AI pricing panel.
- **SQLite timezone** — SQLite does not store timezone-aware datetimes natively. All `created_at` fields use UTC offset to ensure correct analytics aggregation.
- **Stale reset-password links** — Each password-reset email bakes in whatever `FRONTEND_BASE_URL` was set to at the time it was sent. If you change `FRONTEND_BASE_URL` (e.g. switching between same-computer and phone testing), previously sent reset emails will still point at the old address. Request a new reset email after changing it.
- **LAN IP changes across networks** — The LAN-IP values in both `.env` files are tied to whatever network your computer is currently on. Switching Wi-Fi networks will very likely assign a new IP, requiring both `.env` files to be updated again (see [Testing on a Phone or Another Device](#testing-on-a-phone-or-another-device-same-wi-fi)).
- **Media files in production** — Room images are served by Django in development. In production, configure a proper web server (Nginx) or cloud storage (AWS S3) to serve media files.
- **Vite base path** — `vite.config.js` sets `base` conditionally: `/static/` when running `npm run build` (so Django can serve the built assets correctly from `/static/`), and `/` when running `npm run dev` (so the dev server serves the app at its own root). This is automatic and doesn't need to be changed by hand when switching between development and a production build.

---

## License

This project is developed as part of the Final Year Project (FYP) at UTAR. All rights reserved.

---

*Built by Ong Chun Xiang — 242UT24491*
