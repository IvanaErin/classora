# Classora notifications and messaging frontend integration

This update connects the classroom screen to the Laravel endpoints added in the backend update.

## What changed
- Replaces local-only private message sending with `POST /api/messages`.
- Loads conversations from `GET /api/messages/conversations`.
- Loads message history from `GET /api/messages/{userId}` and marks incoming messages read.
- Refreshes the open conversation every 4 seconds and inbox/notification badges every 5 seconds while the classroom screen is open.
- Loads persisted notifications from `GET /api/notifications`.
- Marks notifications read individually or all at once.
- Adds a Messages inbox panel.
- Adds an unread Notifications badge and an unread-people Messages badge.
- The Messages badge counts distinct people with unread messages, not individual message count.

## Apply
1. Back up your current Expo project.
2. Copy the contents of this frontend project over your existing `classora` project, or replace only `src/app/classroom/[id].tsx` with the supplied updated file.
3. Make sure the Laravel backend update is installed and run `php artisan migrate`.
4. Start the Laravel API and Expo app.

## API URL
The existing classroom screen uses `http://127.0.0.1:8000/api`. This integration preserves that existing setting. For a physical phone, change `API_URL` to your computer's LAN IP address (for example `http://192.168.x.x:8000/api`) so the phone can reach the Laravel server.

## Important behavior
- This is in-app notification and message delivery with periodic refresh while the app is open.
- OS push notifications when the app is fully closed are not included in this update; those require Expo push token registration and a push delivery service.
