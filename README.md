# CroMate

Every nutrient counts. Nutrition first. Lifestyle optional.

Mobile-first private nutrition diary. Built with Next.js App Router, strict TypeScript, React, Tailwind CSS, locally adapted shadcn/ui components, Radix, Lucide, Motion, React Hook Form, Zod, Recharts and Supabase. No AI calculation service, Docker or paid API is needed.

## Windows quick start

Use Node.js 24 LTS or compatible newer Node and npm. The workspace already has dependencies. On a fresh checkout run `npm.cmd ci` first.

```powershell
Set-Location D:\CroMate
Copy-Item .env.example .env.local
notepad .env.local
npm.cmd run dev
```

Copy only if the file doesn't exist. Open [localhost:3000](http://localhost:3000). Without credentials the public pages load, accounts report missing configuration and private pages redirect to sign in.

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Project URL from Supabase Connect |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable project key for user-scoped queries |
| USDA_API_KEY | Optional server-only [FoodData Central key](https://fdc.nal.usda.gov/api-key-signup/) for remote searches |

Keep secrets out of Git. Never use a service-role or secret key as the publishable key. Restart after editing environment files.

## Supabase setup

1. Create a dedicated project. In SQL Editor run [001_cromate.sql](supabase/migrations/001_cromate.sql) once as project owner, then [002_reference_sources.sql](supabase/migrations/002_reference_sources.sql) once. Existing v0.1.0 databases with 001 already applied need only 002. Run [seed.sql](supabase/seed.sql) next. The seed is repeatable. Do not import test fixtures. Leave the Data API enabled with public schema exposed and a response row limit of at least 250.
2. Enable email/password authentication, minimum eight characters, and email confirmations as desired. Set Site URL to the app origin. Allow `http://localhost:3000/auth/confirm` and `http://localhost:3000/auth/confirm?reset=1`, plus the corresponding production HTTPS URLs. Use exact deployed origins.
3. Default confirmation links use PKCE. Open them in the browser that requested the link. Alternatively configure [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates) with `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` for signup and `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` for recovery. Configure SMTP and delivery limits for your recipients before inviting friends.
4. Register, verify, sign in and complete onboarding. Check two separate accounts before launch, including recovery, saving and reloading, data export and deletion of a disposable user. Check your Supabase logs for errors.

## Architecture and privacy

- The catch-all page allows only declared screens. Proxy verifies the session before private pages. The server uses HTTP-only SameSite cookies, authenticated Supabase clients, same-origin mutation checks and Zod validation. Keep the original Host and scheme through any reverse proxy.
- PostgreSQL owns access control. Policies compare user_id to auth.uid(). Catalogue rows have a null owner and are read-only to authenticated users. The application queries with the caller’s JWT. A constrained security-definer function can delete only the current auth user. Foreign keys cascade to private tables. The UI requires password confirmation. A valid authenticated client can invoke its own deletion RPC directly.
- Each profile stores its preferences and target inputs together. Recipes own ingredient snapshots, workouts own exercises and foods own servings and nutrient maps in JSONB. Diary entries copy the food composition per 100 g with grams and meal so subsequent edits to recipes cannot rewrite history. Diary days track explicit completion. This layout keeps aggregate writes atomic. Definitions and demographic references are separate relational tables. The engine reads the same versioned TypeScript data used to generate SQL.
- Settings exports private application records as JSON, excluding the shared catalogue and authentication secrets. Keep exports private. Account deletion cannot remove downloaded files or immediate copies in managed backups. Review provider retention, security, applicable privacy requirements and deletion procedures before public launch.
- Search queries are sent only to the selected external provider. No analytics or advertising. The service worker caches just a static offline document. Sign-in, data viewing and logging require connectivity. Install using the browser menu or iOS Share → Add to Home Screen on supported devices over HTTPS or localhost.
- The current client reads the user's history in paginated requests and holds it in memory. Before large-scale rollout, narrow reads to active periods, add incremental sync, shared rate limiting and monitoring. Concurrent edits are last-write-wins. Reload after changes on another device.

## Food data and importing

The library includes 82 published [USDA SR Legacy](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) records. USDA food data are [public domain](https://fdc.nal.usda.gov/api-guide/). IDs, publication dates, names and reported values are in [usda.json](src/data/usda.json). Local aliases and dietary tags are search aids. Check ingredients and allergens independently. Rice, roti, pulses and curd are searchable without an API key. Prepare individual homemade dishes including idli, dosa, sambar, pongal and rasam as weighed recipes or use a known label. No fixed piece or cup weights are assumed.

- To regenerate starter data, extract the linked archive and run `node_modules\.bin\tsx.cmd scripts/usda.ts "D:\path\to\folder-containing-food.csv"`, then `npm.cmd run seed`. Review changes before applying the SQL. This reader targets that archive's quoted CSV layout.
- For additional licensed sources including IFCT, adapt your permitted data to a JSON array matching [the food schema](src/lib/model.ts) and the sample JSON. Use a unique, source-prefixed id, original external identifier, source and edition, date YYYY-MM-DD, explicit food state, category, aliases, diet (Unknown if unsure), servings as unit/grams pairs and nutrients per 100 g. Keys and units are defined in [data.ts](src/lib/nutrition/data.ts). Use null or omit unreported values. Never map IU to mass, plain folate to DFE, plain niacin to NE or available carbs to total carbs. No IFCT redistribution rights or dataset are assumed.
- Run `npm.cmd run seed -- D:\path\foods.json`. Review the generated `supabase/import.sql` and run it in SQL Editor. Matching public ids are updated. Do not commit restricted data. Private user foods stay separate.
- Live USDA searches use server-side HTTPS requests. [Open Food Facts](https://world.openfoodfacts.org/data) results are community supplied under ODbL. Verify package values, units and attribution. Review share-alike obligations before publishing derived data. The adapter limits import to selected mass-based fields and leaves ambiguous carbohydrate totals unavailable. Only use confirmed per-100-g products. No automatic volume-to-mass conversion. Remote search caches public results for one hour in process, limits requests per instance and offers the local library as an alternative on failure.

## Nutrition and limitations

See [Calculation notes](docs/NUTRITION.md). These estimates cannot diagnose deficiency, determine health or replace medical advice. Only adults aged 18–110 can onboard. Update age on birthdays. Mark pregnancy, breastfeeding or specialist care to disable automatic targets. Diary dates use your profile timezone, initially Asia/Kolkata. Sleep uses local clock time across one midnight without DST compensation. Exercise never increases calorie targets.

## Verification

Run `npm.cmd run verify` with local credentials. The command checks Supabase Auth, the REST schema endpoint and both external food adapters. It issues public searches for rice and paneer. If no personal USDA key is present it checks the public DEMO_KEY separately and reports configuration incomplete.

For authenticated checks, create two empty, disposable confirmed users in Supabase Authentication → Users → Add user. Set `CROMATE_TEST_EMAIL_A`, `CROMATE_TEST_PASSWORD_A`, `CROMATE_TEST_EMAIL_B` and `CROMATE_TEST_PASSWORD_B` in the ignored .env.local only. Run `npm.cmd run verify -- --persistence` to check 82 shared foods, 316 reference rows, hosted catalogue search and fresh sign-in. The check refuses writes if A has private records. It inserts one temporary record per owned table, tests that B cannot read, update or delete those specific rows and removes them by owner and generated ID in a finally block. Without B it still tests persistence and exits nonzero for incomplete isolation. Confirm cleanup in the output. Remove the test credentials after testing. The command never runs privileged SQL or deletes accounts. Check registration, email delivery, export and deletion separately.

The local food picker supports Tamil and transliteration aliases, recent portions, favourites and 15 editable recipes. Templates are ingredient suggestions, not standard recipes. Review preparation and ingredients and supply every weight before saving. For ragi or paneer use an external search or a verified label. Ordinary millet is not automatically substituted for finger millet.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run e2e
npm.cmd start
```

Unit tests include an embedded PostgreSQL run via PGlite with local auth roles and auth.uid(). Browser tests require installed Chrome (or set `$env:PW_CHANNEL="msedge"`). The local Playwright server forces loopback Supabase credentials at runtime and refuses external fixture configuration. Test servers bind loopback ports 3517 and 3518. Playwright uses a local Auth/REST protocol fixture, actual Next routes, UI and validation. It does not prove hosted Auth, SMTP, PostgREST, remote food services or deployment work. Screenshots go under test-results. Confirm actual installation on target browsers separately.

## Vercel

Import the project root as Next.js. Use npm and the included build script, a compatible Node runtime and HTTPS. Add the variables above separately for production and preview before building. Use a separate Supabase test project for previews. Apply SQL before signups, configure auth URL allowlists for each origin, then verify sign-in, email links, database isolation, export, providers and installability on the deployed domain. No deployment is performed by these setup scripts.
