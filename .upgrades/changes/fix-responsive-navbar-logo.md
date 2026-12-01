---
type: patch
areas:
  - site
---

## Intent

Keep the storefront logo visible and the header controls within the viewport at narrow widths. Previously flex shrinking could reduce the loaded logo image to zero width. Collection links, search and the mobile drawer now share the `xl` breakpoint so search remains reachable through the drawer below that width.

## Invariants

- The header remains 64px tall; route spacing and fixed positioning are unchanged.
- Language, currency, theme, cart and account actions remain available. Compact labels remain in the accessibility tree.
- Existing locale/currency/authentication actions and GraphQL operations are unchanged.
- Full locale and currency labels return at `sm`; the signed-in greeting is bounded on larger screens.

## Integration guidance

Apply the header spacing and breakpoint changes together with the compact picker/account buttons and the matching account skeleton. Keep the mobile drawer visible until collection links and desktop search appear. For customized logos, extra controls, translations or Tailwind breakpoints, check their combined width before adopting the default spacing. Preserve downstream branding and account behavior.

## Verification

Compare the default English and German headers at 320, 360, 390, 639, 640, 767, 768, 900, 1023, 1024, 1100, 1279, 1280, 1440 and 1920 CSS pixels. Confirm a nonzero logo width, no overlapping controls, and no header overflow. Below `xl`, open the drawer and use its search field; at and above `xl`, confirm the desktop search field and collection navigation. Check compact buttons retain accessible names and keyboard focus. Run the repository's upgrade validation, tests, lint, type check and production build.
