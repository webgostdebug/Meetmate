# MeetMate
Less chatting. More meeting.

## First-time setup
1. Install Node.js (LTS) and PostgreSQL. Create an empty database called `meetmate`.
2. Backend:
       cd backend
       npm install
       copy .env.example .env
       # Set DATABASE_URL in .env to your PostgreSQL connection string.
       npx prisma migrate dev
       npm run dev          -> API on http://localhost:5000
3. Frontend (second terminal):
       cd frontend
       npm install
       npm run dev          -> app on http://localhost:5173

## Features
- Accounts, profiles, and optional location sharing for group midpoint maps.
- Groups with invitations, member roles, polls, voting, and outing RSVPs.
- Shared place suggestions with category, budget, distance, and saved-place filters.
- Shared expenses with per-member splits and settlement tracking.
- Calendar view with `.ics` export, plus in-app outing reminders.
- Notifications for group activity, polls, places, outings, and reminders.

Outing reminders are processed by the backend while it is running and appear in the app's notification feed. The map only shows coordinates a member chooses to save in their profile.

## Tests
    cd backend && npm test
