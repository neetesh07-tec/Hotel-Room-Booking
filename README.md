# Roomly Hotel Booking

Full-stack hotel room booking app built with Node.js, Express, EJS, PostgreSQL, Passport, and vanilla JavaScript.

## Features

- Email/password registration and login with hashed passwords.
- Optional Google OAuth login.
- PostgreSQL-backed sessions, users, rooms, images, bookings, payments, reviews, and ratings.
- Responsive landing page, room grid, room detail gallery, booking flow, dashboard, and admin area.
- One-hour pending-payment reservation timer with automatic expiry cleanup.
- Confirmed-booking-only reviews and dynamic average room ratings.
- CSRF protection, input validation, flash messages, rate limiting, Helmet headers, and server error pages.

## Setup

1. Create a PostgreSQL database named `hotel_booking`.
2. Copy `.env.example` to `.env` and update the values.
3. Install dependencies:

```bash
npm install
```

4. Initialize tables and seed sample data:

```bash
npm run init-db
```

5. Start the app:

```bash
npm start
```

The app runs at `http://localhost:3000`.

Default admin account after seeding:

- Email: `admin@example.com`
- Password: `password`

## Google OAuth

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `APP_URL` in `.env`. Add this callback URL in Google Cloud:

```text
http://localhost:3000/auth/google/callback
```

## Checks

```bash
npm run check
npm audit
```
