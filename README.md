# Caspoli Fort Collins Home Planner

A phone-friendly app for Ryan, Madison and their realtor to plan house tours in Fort Collins and Windsor, CO on **Fri Jan 8 – Mon Jan 11, 2027**.

- **Add homes** by pasting a Zillow, Redfin, Realtor.com or MLS link. The app fills in what it can (address always comes from the link; price, beds, baths and photo when the site allows it), and you type in the rest.
- **Rate** each home Must-See, Maybe or Pass. Ryan and Madison rate separately, and a green **Match** badge shows when you both say Must-See. Swipe a home left to rate it fast.
- **Notes** are shared by default. Mark one "Only me" to keep it private, or tag it as a Highlight or Dealbreaker.
- **Showings:** the realtor marks each home Requested, Confirmed (with a time) or Unavailable.
- **Trip:** press and hold a home and drag it onto a day, or tap the calendar icon. Each day is grouped by area with an **Open route** button for Google Maps.
- **Map:** every home as a pin colored by your ratings. Pick a day to see its numbered route.
- **Drive times and Best order:** minutes between stops, plus a button that reorders a day for the shortest drive.
- **Tour mode:** tap **Start tour** on a day. It shows the next stop with big Navigate buttons. When you finish a showing, tap **Done here, rate it** for a quick scorecard (kitchen, yard, garage, layout), photos and notes.
- **Must-haves:** set the list on the Me tab (beds, price, size, plus things like a 3-car garage). Each home shows how many it meets.
- **Compare:** on the Homes tab, tap **Compare**, pick 2 or 3 homes, and see them side by side with the best value in each row highlighted.
- **Discover (swipe):** homes like your favorites appear as cards. Each of you swipes right to like, left to pass, or up to super-like. If you both like a home, or either of you super-likes it, it goes on the touring list as a Must-See.
- **Activity:** the bell shows what everyone else changed, like new ratings and confirmed showings.
- **Live:** every change shows up on all three phones right away.
- **No accounts:** everyone enters the same room code, then taps their name. The phone remembers it.

Built with Next.js, Tailwind CSS, Lucide icons and Supabase. Hosted free on Vercel.

---

## Setup (about 15 minutes, no coding)

### 1. Create the database (Supabase, free)

1. Go to [supabase.com](https://supabase.com) and sign up (Sign in with GitHub is easiest).
2. Click **New project**. Name it `home-tours`, make up a database password (you won't need it again), pick the region **West US** or **Central US**, and click **Create new project**. Wait about a minute.
3. In the left sidebar, open **SQL Editor**, then click **New query**.
4. Open [`supabase/schema.sql`](supabase/schema.sql) in this repo, copy everything, paste it into the editor, and click **Run**. You should see "Success. No rows returned."
5. Click the **Connect** button at the top of the page (or go to **Project Settings → API Keys**). Copy two things into a note:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **Publishable key** (starts with `sb_publishable_`). If you only see an "anon public" key, use that instead.

### 2. Put the app online (Vercel, free)

1. Go to [vercel.com](https://vercel.com) and sign up with GitHub.
2. Click **Add New… → Project**. Find **fort-collins-home-tours** and click **Import**. If it isn't listed, click **Adjust GitHub App Permissions** and allow Vercel to see the repo.
3. Open **Environment Variables** and add these two:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Publishable key |

4. Click **Deploy**. In about a minute you get a link like `fort-collins-home-tours.vercel.app`.

### 3. Start using it

1. Open your Vercel link on your phone.
2. Type a room code that's hard to guess (for example `CASPOLI-FOCO27`), tap **Continue**, then **Start a new trip**, then tap your name.
3. Go to the **Me** tab and tap **Invite Madison or your realtor** to text them the link. They just tap their name.
4. On iPhone, tap Safari's Share button and choose **Add to Home Screen** so it opens like an app.

**Already set up an earlier version?** Run `supabase/schema.sql` again in the SQL Editor. It's safe to re-run, and it adds what the new features need (scorecards, photos, activity, must-haves, map locations).

If you ever change the environment variables in Vercel, go to **Deployments**, tap the **⋯** on the latest one, and choose **Redeploy**.

---

## Good to know

- **Privacy:** there are no passwords. Anyone who has both the app link and your room code can see and edit your trip, so share the code only with Madison and your realtor. "Only me" notes are hidden in the app, but they aren't encrypted.
- **Link auto-fill:** Zillow and Realtor.com often block apps from reading their pages. When that happens the address still fills in from the link, and you add price and beds by hand. Redfin usually fills in more.
- **Routes:** Google Maps routes up to 10 stops at a time, starting from where you are.
- **Free map services:** addresses are placed on the map with the US Census geocoder (OpenStreetMap as a backup), drive times come from the public OSRM router, and map tiles come from OpenStreetMap. None need keys. They're shared community services, so drive times can occasionally be slow or unavailable.
- **Photos** are stored in a public Supabase storage bucket. Anyone with a photo's exact link could open it, so don't photograph anything private.
- **Supabase free tier** pauses a project after a week with no activity. If the app says it can't load, open Supabase and click **Restore project**.

## Adding homes to the swipe deck

A home search (or anything else) can add candidate homes with one request. First, in Vercel, add an environment variable `INGEST_SECRET` set to a long random password, then redeploy.

```http
POST https://YOUR-APP.vercel.app/api/ingest
Authorization: Bearer YOUR_INGEST_SECRET
Content-Type: application/json

{
  "room": "CASPOLI-FOCO27",
  "candidates": [
    {
      "address": "2810 Example Ln, Windsor, CO 80550",
      "city": "Windsor",
      "price": 715000,
      "beds": 5,
      "baths": 4,
      "sqft": 3900,
      "photo_url": "https://...",
      "listing_url": "https://www.redfin.com/...",
      "source": "Redfin",
      "match_reasons": ["Vaulted ceilings", "Floor-to-ceiling windows"]
    }
  ]
}
```

Only `room` and `address` are required. Links must start with `https://`. You can send up to 200 at a time, and a home already in the room (same address) is skipped, so it's safe to resend. The reply looks like `{"added": 3, "skipped": 1, "skipped_addresses": [...]}`.

## For developers

```bash
cp .env.example .env.local   # add your Supabase URL + key
npm install
npm run dev                  # http://localhost:3000
npm run build                # production build, zero TypeScript errors
```

| Path | What it is |
| --- | --- |
| `app/page.tsx` | Room code + "who's this?" screen |
| `app/(app)/homes` | Homes list with filters and swipe-to-rate |
| `app/(app)/home/[id]` | Home details: ratings, showing, tour day, notes |
| `app/(app)/trip` | Jan 8–11 itinerary with drag and drop and route links |
| `app/(app)/me` | Invite, must-have list, switch person, leave room |
| `app/(app)/map` | Map with rating-colored pins and day routes |
| `app/(app)/tour` | Showing-day mode: next stop, navigate, scorecard, photos |
| `app/(app)/compare` | Side-by-side compare of up to 3 homes |
| `app/(app)/activity` | Activity feed |
| `app/api/geocode`, `app/api/drive` | Free address lookup and drive times |
| `app/api/unfurl` | Reads a listing link and returns address, price, beds, baths, sqft, photo |
| `lib/room-store.tsx` | Supabase data loading, live updates, and actions |
| `lib/listing.ts` | Address-from-link parsing and Fort Collins / Windsor detection |
| `supabase/schema.sql` | Database tables, access rules, and live updates |

To change the app name, edit `lib/brand.ts`. To change people, edit `lib/people.ts`. To change trip dates, edit `lib/trip.ts`.
