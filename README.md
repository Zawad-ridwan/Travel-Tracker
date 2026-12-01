# Travel Tracker

Plan trips, track journeys and collect passport stamps from around the world.
A MERN app (MongoDB, Express, React, Node) written in TypeScript and built only on free services.

**Current stage:** Phase 3 — the map, destination guides and the Toolkit: search any city, read
its guide, see sights and local places, check the weather, add places to a trip, get routes
between them, mark countries on a scratch map and keep a wishlist.
(Phase 2 added trips, budgets and packing; Phase 1 added accounts and profiles.)

## Project structure

```
travel-tracker/
├── client/   React app (Vite, Tailwind CSS, React Router, Motion)
├── server/   Express API
├── shared/   Types and constants used by both
└── .github/  Automatic checks (CI) on GitHub
```

## What you need

- [Node.js](https://nodejs.org) 22.12 or newer (22 or 24 LTS)
- [Git](https://git-scm.com)
- [VS Code](https://code.visualstudio.com) (recommended)

## Getting started

```bash
# 1. Install everything (run in the travel-tracker folder)
npm install

# 2. Create the server's settings file
#    macOS / Linux:
cp server/.env.example server/.env
#    Windows (PowerShell):
copy server\.env.example server\.env

# 3. Fill in server/.env — at least MONGODB_URI and JWT_ACCESS_SECRET.
#    Step-by-step help: SETUP.md

# 4. Start the API and the website together
npm run dev
```

Then open **http://localhost:5173**.
The API runs on http://localhost:4000. Check it at http://localhost:4000/api/health.

## Scripts (run from the travel-tracker folder)

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the client and the server with live reload |
| `npm run build` | Builds both for production |
| `npm start` | Runs the built server |
| `npm test` | Runs all tests |
| `npm run lint` | Checks code style and common mistakes |
| `npm run typecheck` | Checks TypeScript types |
| `npm run format` | Formats every file with Prettier |
| `npm run make-admin -- you@example.com` | Gives an account the admin role |

## Useful pages

- `/` Explore, `/trips`, `/map`, `/community`, `/me`: the five main tabs
- `/login`, `/signup`, `/forgot-password`: account screens
- `/onboarding`: the 3-question welcome quiz
- `/trips/:id`: one trip, with Plan, Budget and Packing tabs (`?tab=budget`, `?tab=packing`)
- `/trips?new=1`: opens the "Plan a trip" form
- `/places/:id`: a destination guide (`/places/kyoto` for curated ones, `/places/g1857910` for searched ones),
  with `?tab=local`, `?tab=weather` and `?tab=map`
- `/map`: scratch map, trips, plans, wishlist and essentials near you
- `/me/settings`: edit profile, photo, password, delete account
- `/admin`: dashboard for admins
- `/styleguide`: every colour and component, plus a live API connection check

## Design system

Colours live as CSS variables in `client/src/styles/index.css`, with a dark-mode set under `.dark`.
Use them as Tailwind classes: `bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-primary`,
`bg-accent-soft`, `text-sun` and so on. Headings use Fraunces and body text uses DM Sans.

Components are in `client/src/components/ui` and are imported from one place:

```tsx
import { Button, Card, Stamp } from '@/components/ui';
```

## API

Every request that changes data must send the header `X-TT-Client` (the React app does this).

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/api/health` | anyone | API and database status |
| POST | `/api/auth/signup` | visitors | Create an account and log in |
| POST | `/api/auth/login` | visitors | Log in |
| POST | `/api/auth/refresh` | logged in | Renew the 15-minute access token |
| POST | `/api/auth/logout` | logged in | Log out this device |
| GET | `/api/auth/me` | logged in | The current user |
| POST | `/api/auth/verify-email` | anyone | Confirm an email with the emailed token |
| POST | `/api/auth/resend-verification` | logged in | Send a new confirmation email |
| POST | `/api/auth/forgot-password` | anyone | Email a reset link |
| POST | `/api/auth/reset-password` | anyone | Set a new password with the emailed token |
| PATCH | `/api/users/me` | logged in | Update profile |
| POST | `/api/users/me/onboarding` | logged in | Save the welcome-quiz answers |
| POST / DELETE | `/api/users/me/avatar` | logged in | Upload or remove a profile photo |
| POST | `/api/users/me/password` | logged in | Change password |
| DELETE | `/api/users/me` | logged in | Delete the account |
| GET | `/api/admin/stats` | admins | Dashboard numbers |
| GET | `/api/admin/users` | admins | Search and page through users |
| GET / POST | `/api/trips` | logged in | List your trips (with totals) / plan a new one |
| GET / PATCH / DELETE | `/api/trips/:id` | owner | One trip: read, edit, delete |
| GET | `/api/trips/:id/calendar.ics` | owner | Calendar file of the trip and its plans |
| POST | `/api/trips/:id/items` | owner | Add a plan to a day (or to Ideas) |
| PATCH / DELETE | `/api/trips/:id/items/:itemId` | owner | Edit, move or remove a plan |
| PUT | `/api/trips/:id/itinerary` | owner | Save the order after drag and drop |
| POST | `/api/trips/:id/expenses` | owner | Log an expense in any currency |
| PATCH / DELETE | `/api/trips/:id/expenses/:expenseId` | owner | Edit or remove an expense |
| POST | `/api/trips/:id/packing` | owner | Add a packing item |
| POST | `/api/trips/:id/packing/template` | owner | Add a ready-made list |
| POST | `/api/trips/:id/packing/unpack-all` | owner | Untick everything |
| PATCH / DELETE | `/api/trips/:id/packing/:itemId` | owner | Tick, rename or remove an item |
| GET | `/api/currency/rates` | anyone | Today's exchange rates (1 USD = x) |
| GET | `/api/places/search?q=` | anyone | Find cities and towns |
| GET | `/api/places/:id` | anyone | A destination: place, guide and sights |
| GET | `/api/places/:id/experiences` | anyone | Food, culture, outdoors, nightlife and shopping nearby |
| GET | `/api/places/weather?lat=&lng=` | anyone | Now and the next 7 days |
| GET | `/api/places/nearby?lat=&lng=&category=` | anyone | Cafés, ATMs, pharmacies… within about 1 km |
| GET | `/api/places/feed` | anyone | Explore destinations (personalised when logged in) |
| POST | `/api/directions` | logged in | A route between stops (walk, cycle, drive) |
| GET / POST | `/api/saved` | logged in | The wishlist / save a place |
| DELETE | `/api/saved/:id` | logged in | Remove from the wishlist |
| GET | `/api/map` | logged in | Everything for the Map tab in one request |
| PUT | `/api/users/me/countries/:code` | logged in | Mark a country visited / wishlist / none |

Every trip endpoint answers with the whole updated trip, so the app always shows exactly what was saved.

## Trips and money

- Each trip keeps its budget in one currency. Expenses can be paid in any of 70+ currencies and
  are converted when you add them (the rate used is saved with the expense).
- Changing a trip's currency converts its expenses and planned costs (and, if you tick the box, the budget).
- Exchange rates come from ExchangeRate-API's free open endpoint (includes BDT), with
  Frankfurter (European Central Bank) as a backup. No API key is needed. The server keeps them
  for 6 hours, so the providers are called only a few times a day.
- Planning a trip earns 20 XP; deleting it takes the XP back.

## Where the map and guide data comes from

All free, and none of them need an account (except the optional routing key):

| Data | Source | Licence / terms |
| --- | --- | --- |
| City search, time zones | [Open-Meteo Geocoding](https://open-meteo.com) (GeoNames) | CC BY 4.0 |
| Weather | [Open-Meteo](https://open-meteo.com) | CC BY 4.0 |
| Guides and sights | [Wikivoyage](https://en.wikivoyage.org) and [Wikipedia](https://en.wikipedia.org) | CC BY-SA 4.0 |
| Local places, nearby essentials | [OpenStreetMap](https://www.openstreetmap.org/copyright) via the Overpass API | ODbL |
| Map pictures | [CARTO basemaps](https://carto.com/attributions) | Free with attribution (non-commercial) |
| Country shapes | Natural Earth via [world-atlas](https://github.com/topojson/world-atlas) | Public domain |
| Routes (optional) | [OpenRouteService](https://openrouteservice.org) | Free key, 2,000 a day |

The server caches every answer (guides for a day, weather for 30 minutes, nearby places for
10 minutes) so the app stays well inside these services' fair-use limits. The app shows the
credits next to the data, as their licences require.

## How login works

- Passwords are hashed with bcrypt; the plain password is never stored.
- Logging in sets two **httpOnly** cookies that page scripts cannot read: a 15-minute access
  token and a 30-day refresh token (stored in the database only as a hash).
- When the access token expires, the app quietly calls `/api/auth/refresh` and retries.
- Logging out, resetting a password or changing it ends sessions on the server.

## Deploying

See **DEPLOY.md** for free hosting on Render.
