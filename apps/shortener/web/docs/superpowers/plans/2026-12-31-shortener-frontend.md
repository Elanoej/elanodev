# Shortener Frontend (`go.elanodev.com.br`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the standalone frontend for `go.elanodev.com.br` matching `apps/web` (`elano.dev`), with customizable client-side QR Codes via `qr-code-styling` and `transitions.dev` motion tokens.

**Architecture:** Plain CSS design tokens + `transitions.dev` motion variables power a centered single-stage UI (Model 2) paired with the modular QR Studio (Model 3). Link creation, validation, Base62 generation, and `localStorage` persistence live behind `src/lib/links.ts` so the Go/DynamoDB API can drop in later without rewriting components.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Bun (`bun add`, `bun test`, `bun run build`, `bun run lint`), `qr-code-styling`.

**Spec:** [2026-12-31-shortener-frontend-design.md](../specs/2026-12-31-shortener-frontend-design.md)

## Global Constraints

- Exact `apps/web` palette: `#09090b`, `rgba(88, 28, 135, 0.20)` top radial glow, `zinc-900/45..72`, `zinc-800/85`, `#9333ea`/`#a855f7`/`#c084fc`/`#d8b4fe`, `#34d399`.
- `transitions.dev` motion tokens in `src/styles/motion.css`, with `@media (prefers-reduced-motion: reduce)` guard.
- Client-side QR generation only (`ADR 0002`), using `qr-code-styling` with error correction `H` and `hideBackgroundDots: true` when a center icon/logo is active.
- Remove unused starter assets/styles (`src/assets/hero.png`, etc. only if unreferenced — keep changes minimal and clean) and leave `bun run build` + `bun run lint` passing.
- Copy in natural Brazilian Portuguese matching `elano.dev`.

## Review Focus

- URL without protocol (e.g., `elanodev.com.br/projetos`) should normalize to `https://elanodev.com.br/projetos`; non-http(s) schemes (`javascript:`, `ftp:`) or invalid strings must return a validation error and trigger `error-shake`.
- Custom alias with spaces, uppercase, accents, or leading/trailing slashes should sanitize cleanly or reject invalid slugs, and duplicate aliases must show a clear inline error instead of silently overwriting.
- Corrupted or unavailable `localStorage` data must fall back safely to the seeded demo links without crashing the app.
- Uploaded QR center logo files larger than a reasonable size (e.g., > 2 MB) or non-image types must show an inline message instead of breaking QR rendering.
- Rapidly switching links, QR themes, dot/corner styles, or pressing `Escape` in the modal must never leak duplicate `<canvas>`/`<svg>` nodes inside the `qr-code-styling` mount container or leave focus trapped.

---

### Task 1: Dependencies, Tokens, and Motion System

**Files:**
- Modify: `package.json`, `index.html`
- Create: `src/styles/tokens.css`, `src/styles/motion.css`
- Modify: `src/index.css`

**Interfaces:**
- Produces: CSS custom properties (`--bg`, `--surface-*`, `--border-*`, `--purple-*`, `--emerald-400`, `--duration-*`, `--ease-*`, `--blur-*`) and reusable motion classes (`.swap-btn`, `.qr-swap`, `.drawer`, `.error-shake`, `.pop-in`).

- [ ] **Step 1: Install `qr-code-styling`**
  Run: `bun add qr-code-styling`
  Expected: `qr-code-styling` added to `package.json` and `bun.lock` updated.
- [ ] **Step 2: Update `index.html`**
  Set `<html lang="pt-BR" class="dark">`, page title `go.elanodev.com.br | Encurtador de Links`, meta description in Portuguese, and Google Fonts link for `Inter` + `JetBrains Mono` with system fallbacks.
- [ ] **Step 3: Create `src/styles/tokens.css` and `src/styles/motion.css`**
  Define exact `apps/web` color tokens, typography stacks, and `transitions.dev` duration/easing/blur tokens (`--duration-stagger: 40ms`, `--duration-quick: 150ms`, `--duration-fast: 250ms`, `--duration-medium: 350ms`, `--duration-slow: 400ms`, `--ease-smooth-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-bounce: cubic-bezier(0.34, 1.36, 0.64, 1)`, `--blur-small: 2px`, `--blur-medium: 3px`), plus `@media (prefers-reduced-motion: reduce)`.
- [ ] **Step 4: Replace `src/index.css`**
  Import `tokens.css` and `motion.css`, set `#09090b` background with `radial-gradient(ellipse at top, rgba(88, 28, 135, 0.2), #09090b 58%)`, selection styles, and visible keyboard `:focus-visible`.

---

### Task 2: Link Store & QR Presets Logic (TDD)

**Files:**
- Create: `src/lib/links.ts`, `src/lib/links.test.ts`
- Create: `src/lib/qrPresets.ts`, `src/lib/qrPresets.test.ts`

**Interfaces:**
- Produces (`src/lib/links.ts`):
  - `ShortLink` type (`id`, `code`, `originalUrl`, `shortUrl`, `clicks`, `createdAt`)
  - `SHORT_DOMAIN = 'go.elanodev.com.br'`
  - `normalizeUrl(input: string): { ok: true; url: string } | { ok: false; error: string }`
  - `validateAlias(input: string): { ok: true; code: string } | { ok: false; error: string }`
  - `generateCode(length?: number): string` (Base62)
  - `createShortLink(input: { url: string; alias?: string }, existing: ShortLink[]): { ok: true; link: ShortLink } | { ok: false; error: string }`
  - `loadLinks(storage?: Storage): ShortLink[]`, `saveLinks(links: ShortLink[], storage?: Storage): void`
  - `SEED_LINKS: ShortLink[]`
- Produces (`src/lib/qrPresets.ts`):
  - `QrThemeId = 'light' | 'purple' | 'dark'`
  - `QrDotType = 'square' | 'rounded' | 'dots' | 'classy-rounded'`
  - `QrCornerType = 'square' | 'extra-rounded' | 'dot'`
  - `QrLogoPresetId = 'none' | 'elano' | 'link' | 'custom'`
  - `QrConfig` interface
  - `QR_THEMES`, `QR_DOT_OPTIONS`, `QR_CORNER_OPTIONS`, `QR_LOGO_PRESETS`
  - `DEFAULT_QR_CONFIG: QrConfig`
  - `resolveQrLogoImage(config: QrConfig): string | undefined`
  - `buildQrStylingOptions(data: string, config: QrConfig, size: number): Options`

- [ ] **Step 1: Write failing tests in `src/lib/links.test.ts`**
  Cover: normalizing URL without scheme, rejecting `javascript:` and invalid strings, rejecting duplicate aliases, sanitizing/validating alias characters, generating Base62 codes of expected length, falling back to `SEED_LINKS` when `localStorage` contains invalid JSON.
- [ ] **Step 2: Write failing tests in `src/lib/qrPresets.test.ts`**
  Cover: each theme preset colors, `errorCorrectionLevel: 'H'`, `hideBackgroundDots: true` when logo preset or custom data URL is set, `image: undefined` when logo is `'none'`, dot/corner option mapping.
- [ ] **Step 3: Run tests to verify failure**
  Run: `bun test`
  Expected: FAIL (modules not found).
- [ ] **Step 4: Implement `src/lib/links.ts` and `src/lib/qrPresets.ts`**
- [ ] **Step 5: Run tests to verify pass**
  Run: `bun test`
  Expected: PASS.

---

### Task 3: QR Studio & Modal Components

**Files:**
- Create: `src/components/QrCanvas.tsx`
- Create: `src/components/QrStudio.tsx`
- Create: `src/components/QrModal.tsx`

**Interfaces:**
- Consumes: `QrConfig`, `QR_THEMES`, `QR_DOT_OPTIONS`, `QR_CORNER_OPTIONS`, `QR_LOGO_PRESETS`, `buildQrStylingOptions` from `src/lib/qrPresets.ts`.
- Produces:
  - `QrCanvas`: mounts a single `QRCodeStyling` instance in a ref container, clears before appending, calls `.update(...)` on prop changes.
  - `QrStudio`: renders live QR preview, 3 theme buttons (`Claro` / `Roxo` / `Escuro`), expandable `Personalizar QR` drawer (dot shape, corner shape, center logo presets + validated file upload <= 2 MB), `Ampliar` button, and `Baixar SVG` / `Baixar PNG` triggers (via `QRCodeStyling.download`).
  - `QrModal`: accessible dialog with `modal-open-close` transition, `Escape` key handler, backdrop click close, larger preview, and SVG/PNG download buttons.

- [ ] **Step 1: Implement `src/components/QrCanvas.tsx`** using a single `useRef<QRCodeStyling | null>(null)` instance to avoid duplicate canvases/SVGs on rapid updates.
- [ ] **Step 2: Implement `src/components/QrStudio.tsx`** with clean Portuguese labels, collapsible `Personalizar QR` drawer using CSS grid-row `card-resize`, `panel-reveal` blur transition on theme/style/link change, and file type/size validation (images only, max 2 MB) with inline error text.
- [ ] **Step 3: Implement `src/components/QrModal.tsx`** with `aria-modal="true"`, `role="dialog"`, `Escape` close, and focus restoration to the trigger button.

---

### Task 4: Main Page (Model 2 + Model 3 QR Studio) & Polish

**Files:**
- Modify: `src/App.tsx`, `src/App.css`

**Interfaces:**
- Consumes: `src/lib/links.ts`, `src/lib/qrPresets.ts`, `src/components/QrStudio.tsx`, `src/components/QrModal.tsx`.

- [ ] **Step 1: Build `src/App.tsx`**
  - Minimal `elano.dev` header + `go.elanodev.com.br` chip.
  - Centered hero (`max-width: 880px`) with command-bar form (URL input, collapsible optional alias drawer, `Encurtar` button, inline validation + `error-shake`).
  - Two-column result stage: left shows active `go.elanodev.com.br/{code}`, truncated original URL, click count (`emerald-400`, `number-pop-in`), `Copiar link` (`text-states-swap`), `Ampliar QR`, quick `SVG`/`PNG` export; right renders `<QrStudio />`.
  - Compact clickable recent links pills below the stage (clicking switches the active link and updates the QR with `panel-reveal`).
  - Subtle bottom toast notification (`notification-badge` motion) when copying, creating, or downloading.
- [ ] **Step 2: Style everything cleanly in `src/App.css`**
  Follow `apps/web` tokens strictly, ensure full mobile responsiveness (stacking cleanly below `820px`), visible focus rings, and zero CSS specificity conflicts.
- [ ] **Step 3: Run full verification**
  Run: `bun test && bun run lint && bun run build`
  Expected: All unit tests pass, zero lint errors, clean TypeScript + Vite production build.

---

### Task 5: Manual Cleanup Check & Self-Review

- [ ] Remove temporary `.superpowers/` mockup preview files? *(Leave `.superpowers/` or ask user before deleting; do not touch anything outside `src/`/`index.html`/`package.json` unexpectedly.)*
- [ ] Confirm `bun run dev` builds/serves cleanly and summarize what was built plus how to plug the real Go/DynamoDB API into `src/lib/links.ts`.
