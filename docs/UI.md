# UI, motion and accessibility

Phase 5 upgraded the presentation without changing routes, server actions or the
database schema. All animation is decorative: every screen still works with
JavaScript-driven motion disabled.

## What moves, and where

| Surface | Behaviour | File |
|---|---|---|
| Landing hero | Staggered headline, copy and call-to-action; drifting gradient orbs; rising live-stat cards | `app/page.tsx`, `components/hero-motion.tsx` |
| Landing sections | Scroll-reveal for recent items, categories, safety and FAQ | `components/public-motion.tsx` (`Reveal`) |
| Card lists | Staggered entrance for reports, matches, messages, notifications, dashboard stats | `StaggerList` |
| Report cards | Lift + image zoom on hover | `components/status.tsx` |
| Status timeline | Each history row rises in with a short stagger | `components/status.tsx` |
| Match score | SVG ring draws to the score | `components/match-score.tsx` |
| Page changes | Soft fade/slide for the signed-in app and auth screens | `PageTransition` |
| OTP handover | Six-box code entry, animated owner code reveal, success check when recovered | `components/otp-input.tsx`, `components/success-check.tsx`, `components/handover-panel.tsx` |
| Toasts | Bottom-corner feedback for errors and saved actions (CSS-only stack) | `components/toast.tsx` |
| FAQ | Height-animated disclosure (CSS grid transition, no motion library) | `components/faq.tsx` |
| Loading | Route-group skeleton with card placeholders | `app/(app)/loading.tsx`, `components/skeletons.tsx` |
| Theme | Animated sun/moon toggle with stable hydration | `components/theme-provider.tsx` |
| Public scroll | Lenis smooth scrolling on mouse-driven public pages, mounted only with `SiteHeader` | `components/smooth-scroll.tsx` |

## Public pages vs the app

`SmoothScroll` is rendered by `SiteHeader`, so it runs on `/`, the auth pages,
`/safety`, `/privacy` and `/admin/login`. It is skipped for reduced-motion users
and on touch/coarse-pointer devices, where native scrolling is better and a
permanent animation loop would only cost battery. The signed-in dashboard uses
`AppNav` and keeps native scrolling, which is safer for long lists, chat polling
and sticky sidebars.

The public header and footer use plain anchors rather than `next/link`. A full
page load is cheap on these pages, and it stops Next from pulling the signed-in
layout chunk (and Framer Motion) into the public bundle. The app and admin
consoles keep client-side navigation.

`lenis` is the only package added in Phase 5. It adds inertia-based wheel
scrolling and is skipped entirely for reduced motion and touch input.

## Reduced motion

Every Framer-motion component checks `useReducedMotion()` and returns static
markup when it is true. CSS-only effects (hero rise, timeline, toasts, FAQ,
empty-state dots) are disabled by the global media query in `app/globals.css`,
which forces animation and transition durations to `0.01ms` and removes delays.
`html { scroll-behavior: smooth }` is only applied when reduced motion is **not**
requested, and Lenis is not mounted at all.

## Performance notes

- Public pages use CSS-only motion (`components/public-motion.tsx` plus
  `animate-rise` / `scroll-reveal` in `app/globals.css`) so the landing page does
  not load Framer Motion. Scroll reveals use `animation-timeline: view()` where
  supported and render normally where it is not.
- Public navigation uses plain anchors, so the public bundle does not include the
  signed-in layout or Framer Motion; toasts are mounted only in the app shell.
- The first hero item (headline) is static and below-the-fold sections use
  `content-visibility: auto`, keeping first paint and LCP cheap on phones.
- Fonts are self-hosted in `public/fonts` and preloaded from `app/layout.tsx`, so
  text uses the real face without a network round-trip to a font CDN.
- App links keep `prefetch={false}` where a route is not part of the current
  flow, so signing in is not prefetched while the landing page is still loading.
- Animations use `opacity` and `transform` wherever possible; no layout-heavy
  animation loops run on data pages.
- The landing page uses `revalidate = 300`, so stats and recent items stay cached.
- Illustrations are inline SVG/Lucide icons, not extra image requests.
- Skeletons are CSS-only (`animate-pulse`) and disappear as soon as the server
  component streams in.
- The signed-in bundle keeps its previous route sizes; the largest growth is the
  landing page, which is still under ~155 kB first-load JS in the production build.

## Accessibility checklist

- Skip link, `#main` landmark and visible `:focus-visible` ring are unchanged.
- The FAQ uses buttons with `aria-expanded` / `aria-controls` and a labelled region.
- OTP boxes expose `Digit N of 6`, accept paste, support arrow keys and backspace
  and add `aria-invalid` on failure.
- Success and toast regions use `role="status"` / `aria-live`.
- Decorative SVGs and motion layers are `aria-hidden`.
- Theme toggle exposes a changing `aria-label` and `aria-pressed`.
- Empty states keep text plus an illustration, so meaning never depends on the art.
- Animations never hide content permanently for reduced-motion users.

## How to check it locally

1. `npm run dev`, open http://localhost:3000.
2. Scroll the landing page: hero, recent items, steps, categories, safety and FAQ
   should enter smoothly. In DevTools, emulate **prefers-reduced-motion: reduce**
   and reload — everything should appear immediately with no Lenis smoothing.
3. Toggle the theme in the header; the icon should rotate and the page should stay
   readable in both modes.
4. Sign in, open **My reports**, **Search**, **Matches**, **Messages** and
   **Notifications**; cards should stagger in and hover-lift, and the match ring
   should draw to its score.
5. Open a conversation with an accepted connection, generate a handover code as
   the owner, then enter it as the finder. The code boxes advance automatically
   and the recovered state shows the success animation.
6. Throttle the network and navigate between app pages to see the skeleton.
