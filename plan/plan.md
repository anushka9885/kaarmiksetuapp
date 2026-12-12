## Plan

### 1. Set admin password for `maruthianushkabonam@gmail.com`

Run a database migration that updates the password for this auth user using Postgres' `crypt()` with bcrypt:

```sql
UPDATE auth.users
SET encrypted_password = crypt('anushka@2566', gen_salt('bf')),
    updated_at = now()
WHERE email = 'maruthianushkabonam@gmail.com';
```

After this runs, sign in flow:
- Go to landing page → click **Customer** (or Worker)
- Email: `maruthianushkabonam@gmail.com`
- Password: `anushka@2566`
- App auto-detects admin role and redirects to `/admin/dashboard`

Security note: storing/sharing plaintext admin passwords in chat is risky. After first login, change it from Settings.

### 2. Make default theme pure white

Currently the app already starts in light mode, but the background is a slightly off-white (`hsl(210 20% 98%)`). To make it crisp white and remove the inherited "dark by default" risk:

- **`src/index.css`**: change `:root` tokens so the base surface is pure white:
  - `--background: 0 0% 100%`
  - `--card`, `--popover`, `--sidebar-background` stay at `0 0% 100%`
  - Slightly lighten `--secondary` / `--muted` to `210 20% 97%` so cards still have subtle separation
- **`src/contexts/ThemeContext.tsx`**: explicitly remove the `dark` class on mount and force-default to `"light"` (it already defaults to light, but we'll also clear any stale class set by the browser/PWA cache).
- **`index.html` / `public/manifest.json`**: keep `theme-color` red (brand) — this only affects the mobile status bar, not the page background.

No other files need changing. Dark mode toggle still works for users who want it; only the default and base colors change.
