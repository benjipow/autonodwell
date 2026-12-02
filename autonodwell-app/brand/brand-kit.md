# Autonodwell — Brand Kit

**Version 1.1 · updated December 1, 2026** · Companion to [`brand-os-playbook.md`](brand-os-playbook.md)

This is the quick-reference version of the brand: how it looks and how it sounds. Use it for anything public (website, app, ads, social posts, decks, email, one-sheets). `brand-os-playbook.md` holds the Edition 1.1 pages, which replace the matching pages of the Edition 1.0 playbook (the "Autonodwell Werkroom playbook" document). When this kit and the playbook disagree, the playbook wins; flag the conflict so this file gets fixed.

The visual values below are taken from the live site (`website/index.html`), which is the current visual reference.

---

## 1. Name

- Always **Autonodwell**: one word, capital A only. Never "AutonoDwell", "Autono Dwell", "Automodwell" or "Autonwell".
- Working name, subject to trademark review. Don't add ™ or ® until that review is done.

## 2. Taglines (two only)

| | Line | Where it goes |
| --- | --- | --- |
| **Tagline A — consumer** | Home Design From What You Can Afford | Ads, ad landing pages, the app, consumer email |
| **Tagline B — mission** | Making the American Dream Buildable Again | **Website homepage headline** (Sarah's decision, Nov 30, 2026), PR, investor materials, keynotes, Sarah's LinkedIn |

- Never use both as headlines in the same piece.
- Don't change the homepage headline without Sarah's sign-off.
- No new taglines. "Your home, your future, your way" is **retired** everywhere, including page closings.
- Philosophy line (not a tagline): *Start with what families can afford. Design backward from there.*
- Launch campaign name: **Build Backward** (not "Design Backward").

**The differentiator (supporting line, never a headline tagline):**
> Most tools show you a house. We get it permitted, cut and delivered.

**The four-word promise:** **Designed · Permitted · Cut · Delivered.** Always in this order. Until Sarah confirms the open items (architect of record by state, who cuts the kit, shipping responsibility), carry: *"In development; availability depends on your state and site."*

## 3. The company in one sentence

- **Consumer:** Autonodwell connects landowners with a licensed architect, a home cost estimate and a permit roadmap for their land, before they commit.
- **Investor:** Autonodwell is a homebuilding platform where one model produces the permit-ready construction documents, a pre-cut kit of parts and the trade bid packages, so homes can be priced before they're designed and built the way they were approved.
- **Homepage and app subtext (approved):** Design a home around your budget. Get a licensed architect, a cost estimate and a permit roadmap for your land, before you commit.
- **Retired:** "Autonodwell is a homebuilding platform connecting family budgets to custom home design, land, and financing in one seamless process."

## 4. Logo

| File | Use |
| --- | --- |
| [`assets/logo.svg`](assets/logo.svg) | Primary logo mark (vector). Use this wherever possible. |
| [`assets/logo.png`](assets/logo.png) | 512 × 477 PNG for tools that won't take SVG |
| [`assets/favicon.svg`](assets/favicon.svg) | Favicon / app icon |

- The mark is **Stake orange `#FF5C34`**. On Stake-colored backgrounds, use the mark in Cassis `#351E28`.
- Keep clear space around the mark of at least half its height.
- Don't recolor outside the palette, stretch, rotate, outline, add shadows or put it on busy photos.
- The wordmark on the site is set in Archivo (the display font) in Cassis.

## 5. Color palette

| Name | Hex | Role |
| --- | --- | --- |
| **Sky** (`--ink`) | `#D7EFFF` | Main page background. Pale blueprint blue: the signature look. |
| **Sky light** (`--ink-2`) | `#EAF7FF` | Cards, sheets, panels on Sky |
| **Cassis** | `#351E28` | Headlines, logo wordmark, key UI text, dark buttons |
| **Ink black** (`--bone`) | `#121212` | Body text |
| **Mute** | `#6B5662` | Secondary text, captions, labels |
| **Stake** | `#FF5C34` | Accent: logo, primary buttons, highlighted words, active states. Use sparingly. |
| **Wasabi** | `#E9F056` | Highlight color for feature sections and hover text on Cassis |
| **Sage** | `#AEB8A0` | Footer and calm section backgrounds |
| Line | `rgba(53,30,40,.16)` | Hairline rules and borders |

**Rules**
- Sky is the default canvas. **No cream, beige or off-white backgrounds**; Sarah's direction is that the generic cream "AI design" look is what we must not look like. Design is the differentiator.
- One Stake accent per view is usually enough (a button, one highlighted word, a number).
- Text on Sky, Sky light, Wasabi or Sage is Cassis or Ink black. Text on Cassis is Sky or Wasabi.
- Phone and app mockups use dark screens (`#121212` with `#E9F6FF` text).

## 6. Typography

All three are free Google Fonts.

| Role | Font | How it's used |
| --- | --- | --- |
| **Display / UI** | **Archivo** (variable, width 62–125, weight 300–800) | Headlines set wide and heavy: width ~118, weight ~620, tight line-height (0.95) and letter-spacing (−0.035em). Body copy in Archivo at normal width, 17px / 1.55. |
| **Editorial** | **Newsreader** (serif, light 300–350, italics) | Lead paragraphs, pull quotes, step subtitles. Adds warmth next to the architectural display type. |
| **Technical labels** | **IBM Plex Mono** (400/500) | Small uppercase labels, step numbers, data, "title block" details. 12px, uppercase, letter-spacing 0.08em, Mute color. |

**Rules**
- Headlines: short and declarative. Highlight one word in Stake or italic where it helps ("Making the American Dream *buildable* again.").
- Keep paragraphs to about 62 characters wide.
- Fallbacks: Helvetica Neue / Arial (display), Georgia (serif), Menlo (mono).

Google Fonts embed:

```
https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..800&family=Newsreader:ital,opsz,wght@0,6..72,300..500;1,6..72,300..500&family=IBM+Plex+Mono:wght@400;500&display=swap
```

## 7. Design direction

The look is **architectural**: blueprint blue, drawing-set details, crisp hairlines, generous space. It should feel like an architect's drawing set crossed with a confident tech brand (Sarah has pointed to Anduril's site as a reference for confidence and restraint), not a cozy real-estate template.

- Architectural clarity over decoration. Hairline borders, grids, plan drawings, title-block details.
- Make numbers and assumptions legible; costs are part of the design, not fine print.
- Prefer original diagrams, Revit models, plans and project materials over stock imagery.
- Never present renderings as completed or available homes. Label concepts as concepts.
- Buttons: outlined in Stake by default; filled Stake for the primary action; Cassis fill with Wasabi text on hover for big CTAs.
- Motion: smooth and calm (ease `cubic-bezier(.16,1,.3,1)`), and respect reduced-motion settings.

**Photography**
- Real homes with daylight, warm wood and lived-in calm: the five-senses promise.
- Current house styles in use: Craftsman, Mid-century modern (1-story, 2-story, A-frame, wing) and Pop (see `website/img/styles/`).
- Sarah's photo: `website/img/sarah.jpg`.
- No staged stock families, no luxury mansions, no factory floors presented as ours.

## 8. Voice in one minute

**Personality:** visionary without being vague · technical without being inaccessible · outspoken without being careless · design-conscious without being elitist · ambitious without pretending the hard work is finished.

**Cadence:** provocation → explanation → evidence → implication.

**Customer is the hero.** Zero cognitive load. Tie it to survival and savings. Memorable, repeatable lines.

**Use:** buildable · financeable · attainable · thoughtfully designed · real costs · real constraints · repeatable · estimate · an architect in your corner · design backward · from design to delivery.

**Avoid:** guaranteed affordable · revolutionizing · disrupting (without explanation) · zero risk · instant permits · permits in X weeks · guaranteed approval · fully automated · lender approved · unsupported savings percentages · "we help everyone" · generic "high quality" · **"quote"** (say "estimate" until numbers are binding) · "manufactured home" · "prefab" as a headline · "compounds the fragmentation".

**Architect, not consultant:** in customer copy, the person who reviews a design is **a licensed architect**, never "a consultant". The next step after an estimate is **a free 30-minute call with a licensed architect**.

**Register:** Sarah can be direct and occasionally irreverent on personal channels. Investor, lender and customer-transaction materials stay precise. *Keep the conviction. Adjust the register.*

**Quotable lines:**
- "Most tools show you a house. We get it permitted, cut and delivered."
- "We don't fight the industry's fragmentation. We organize it."
- "What the city approves is what gets built."
- "Housing doesn't have a dream problem. It has a process problem."
- "You own the land. You just don't know where to start."
- "Know the cost and the team from day one."
- "Most people haven't lost the dream. They've shelved it."
- "An architect in your corner from the very first step."
- "You shouldn't have to bet your land on a guess."

## 9. Offers and required disclaimers

| Offer | Say | Required boundary copy |
| --- | --- | --- |
| **Free App** | Design your home and see a cost estimate for any U.S. ZIP code. | "Estimates are preliminary, based on regional construction cost data, and are not a quote." |
| **Free Lot Check** (CA + FL first) | An architect reviews your lot and sends a one-page summary in 2–3 business days. | "Lot checks are preliminary. Setback and zoning rules vary by jurisdiction." |
| **Next step** | A free 30-minute call with a licensed architect. | |
| **Permit Package** (planned, paid) | "Start your permit package." | Scope, price, states and credit terms must be confirmed by Sarah before it appears anywhere public. |

Also: a concept image is not a construction-ready plan; an affordability estimate is not mortgage preapproval.

## 10. Never claim (credibility rules)

Do not say or imply any of these unless Sarah has confirmed it's true and public:

- Completed commercial pilots (approved: "Our early outputs have been reviewed by experienced development professionals." Never: "a paid Irvine Company pilot")
- Mortgage approvals or lender-approved outputs
- Guaranteed prices, savings or permit timelines
- Factory capacity or signed suppliers
- Customer deposits or financing commitments
- That one design works everywhere (it's one platform with engineered regional versions)
- Permit timelines or guaranteed approvals (say "we handle the permit process")
- That a law has fixed modular financing (the ROAD to Housing Act *directs* FHA to fix it)
- A factory, manufacturing plans, or serving government, healthcare or commercial markets (the post-seed milestone and revenue options are internal and investor-only)
- Any relationship with Built, Wesfarmers or Built Living (a benchmark we study, nothing more)
- Named relationships (Forge Architecture, Bay Area Council, etc.) without Sarah's sign-off
- "AI-enabled" unless the specific AI component can be named; otherwise "data-driven"

**Ambitious about the future, exact about the present.**

## 11. Founder facts (one version everywhere)

- **Sarah Sapone**, architect and founder. Public face for podcasts, keynotes, LinkedIn and press.
- Years of experience and "over a thousand affordable homes": **[VERIFY]** before use. "17+ years" and "two decades" both appear in drafts; pick one and update the bio, press release, deck and one-sheet together.
- Benji Pow writes scripts, posts and pitches; Sarah approves in a weekly batch review.

## 12. Contact and site rules

- No email addresses, phone numbers or direct contact details anywhere public. All contact goes through the inquiry form.
- Consumer CTAs: "Try It Free" (app) or "Get a free lot check".
- Paid housing ads must run under Meta's Housing Special Ad Category and land on pages that match the ad and carry the estimate disclaimer.

---

## Pre-publish checklist

Run through this before anything goes live:

- [ ] Right tagline for the channel (A for ads and the app / B for the homepage, PR and investors), and not both as headlines
- [ ] "Licensed architect", never "consultant"
- [ ] Differentiator claims carry the "In development" line until Sarah confirms the open items
- [ ] "Autonodwell" spelled correctly
- [ ] Sky background, palette colors only, no cream
- [ ] Archivo / Newsreader / IBM Plex Mono
- [ ] "Estimate", never "quote"
- [ ] Disclaimer present wherever an estimate or lot check is offered
- [ ] Nothing from the "Never claim" list
- [ ] Any [VERIFY] fact confirmed by Sarah
- [ ] No direct contact details
