Never put LiteLLM tokens or API keys in `localStorage`. `localStorage` survives browser close. Prefer `httpOnly` cookies, or `sessionStorage` at most, understanding that any web storage is readable by injected scripts (XSS), and only httpOnly cookies are not

When you fix lint violations that are grandfathered in `eslint-suppressions.json`, run `eslint . --prune-suppressions` and commit the updated baseline so the gate ratchets down instead of leaving a stale suppression

`src/lib/http/schema.d.ts` is generated from the proxy's OpenAPI spec; never hand-edit it. After changing a backend route or response model that the dashboard consumes, run `npm run gen:api` and commit the result (CI `Check UI API Types Sync` enforces this)

Colors, fonts and radii come from the design tokens in `src/styles/tokens.css` (with the Tremor theme in `src/styles/tremor-theme.css` and the `bg-grad`, `bg-grad-y`, `bg-grad-solid`, `text-grad`, `border-grad`, `eyebrow`, `glass` and `glow` utilities in `src/styles/effects.css`), and antd gets the same palette from `src/lib/theme/antdTokens.ts`. Use semantic classes such as `bg-card`, `text-muted-foreground`, `text-ok` or `bg-warn` in new and restyled code, never raw hex, `gray-*`, `indigo-*` or other palette colors, and change a color in those two places rather than in a component
