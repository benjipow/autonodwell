# Test B landing page: Free Lot Check

**Status:** Planned, not built · **Owner:** Benji · **Approver:** Sarah · **Written:** 2026-11-30
**Campaign:** Build Backward, Flight 1 (Jan 12 – Feb 8, 2027) · **Readout:** Feb 13, 2027
**Sources:** Brand OS Playbook 1.1 (Pages 04, 07, 10, 13, 13A), Sprint 1 Messaging Canvas, Competitor SWOT (2026-11-29), differentiator strategy (2026-11-30)

This is the spec for the **Test B** landing page. Test A (design from your budget) already runs on `/try-it-free`. The playbook requires every landing page to match its ad, so lot-check ads need their own page.

---

## 1. The test

| | Test A (live) | Test B (this page) |
|---|---|---|
| URL | `/try-it-free` | `/lot-check` |
| Offer | Free app: design from your budget, see an estimate | Free lot check: what your land can hold and what it takes |
| Change story | **In control:** from a lot full of questions to a plan | **Protected:** an architect in your corner before anything breaks ground |
| Conversion | Questionnaire completed | Lot-check request submitted |
| Ad budget share | About 70% | About 30% |

**Hypothesis:** landowners with no plan ("unconfident") respond better to a lot check than to an app, because their first question is "what can I build here?", not "what does a home cost?"

**Why only 30%:** FutureLot already gives homeowners a free, instant lot report in all 50 states. Our version only wins if it's clearly different: **a licensed architect looks at your lot and tells you what it can hold, what it would take and the next step.** It's a person, not a printout.

---

## 2. Page rules

- **URL:** `/try-it-free` pattern: `noindex`, not in nav, footer or sitemap. Add `lot-check` to `site-meta.json` (`noindex: true`) and to the router `PATHS`.
- **Hide** the main nav and the "Get Exclusive Rates" pop-up (same as `/try-it-free`).
- **Ad tracking:** the existing `anSource()` script already adds `utm_*` and `gclid` to the lead email.
- **One orange element per view** (the main button). Brand-kit colours and fonts only.
- **Estimate disclaimer and lender line** in the footer note.
- **Meta:** run under Housing Special Ad Category (no age, gender or ZIP targeting; 15-mile minimum radius). Traffic goes to this page's form, not an instant form.
- **Paid traffic:** California and Florida only. The form still accepts any state (non-CA/FL requests get the "not available yet" reply, see section 5).

---

## 3. Page copy (draft for Sarah's edit)

### Hero
- **Eyebrow:** For landowners · Free lot check
- **H1:** What can your land actually hold?
- **Lede:** You own the land. You just don't know where to start. Send us your lot, and a licensed architect will review it and tell you what it can likely hold, what it would take to build, and your next step, before you commit.
- **Button:** Get my free lot check
- **Note:** Free. Reviewed by an architect, not a bot. California and Florida first.
- **Image:** the lot-pin marker over open land (brand kit), not a finished house.

### Sound familiar?
- **H2:** You shouldn't have to bet your land on a guess.
- "Still paying taxes on empty land."
- "I don't even know what I'm allowed to build."
- "I don't want to get taken by a builder."

### How the lot check works
1. **Tell us about your lot.** The address or parcel number, and what you'd like to build. "Not sure yet" is fine.
2. **An architect reviews it.** Zoning, setbacks, access and utilities for your parcel.
3. **Get your one-page summary** within 2–3 business days: what it can likely hold, what it would take, and the next step.
4. **Talk it through.** Book a free 30-minute call with a licensed architect.

### What you get (the summary)
- What your lot can likely hold: a primary home, an ADU, a second home or a rental
- The main rules that shape it: zoning, setbacks, access, utilities
- What it would take: the permits and studies you're likely to need
- Your next step, and a starting cost estimate from the free app

### Why an architect, not an instant report
- **A person reads your lot.** Rules vary by city and county; an architect checks what applies to yours.
- **It doesn't stop at "allowed."** You also see what it would take and what it could cost.
- **An architect in your corner from the first step.** No sales script, no list of strangers calling you.

### Founder line
"You own the land. You just don't know where to start." Sarah Sapone, AIA, NCARB · Founder and architect. [VERIFY: one version of "17+ years / over a thousand affordable homes" before launch]

### FAQs
- **Is it really free?** Yes. The lot check and the 30-minute call are free. It isn't a reservation, deposit or commitment.
- **How long does it take?** About 2–3 business days. California lots can take longer because local rules are more complex.
- **Is this a permit or a guarantee?** No. It's a preliminary review. Final answers come from your city or county during plan review.
- **Do you sell my information?** No. We use it to review your lot and follow up. See our Privacy policy.
- **Do you offer loans?** No. Autonodwell is not a lender or mortgage broker. Financing comes from a licensed lender you choose.

### Closing
- **H2:** Know what your land can hold before you spend a dollar.
- **Button:** Get my free lot check
- **Fine print:** The lot check is a preliminary review, not a permit, survey, legal opinion or quote. Estimates are preliminary and are not a mortgage preapproval or loan offer. Autonodwell is not a lender or mortgage broker.

---

## 4. The form

Opens in a panel on the page, or as an inline section. Keep it to one screen on mobile.

| Field | Type | Required | Why |
|---|---|---|---|
| First and last name | text | Yes | Contact |
| Email | email | Yes | Send the summary |
| Phone | tel | No | Faster follow-up (speed-to-lead under 5 min) |
| Lot address or parcel number (APN) | text | Yes | The review |
| State | select: CA, FL, Other | Yes | Capacity and the CA/FL split |
| County | text | Yes | Jurisdiction |
| What would you like to build? | chips: Primary home · ADU · Second home · Rental · Not sure | Yes | Goal (counts toward a warm lead) |
| Rough budget | select: Under $250K · $250–400K · $400–600K · $600K+ · Not sure | No | Build Backward fit |
| Timeline | select: 0–6 months · 6–12 months · 12+ months · Just exploring | No | Lead quality |
| Consent | checkbox | Yes | "Autonodwell may contact me about my lot check by email, and by phone or text if I gave a number." |
| Honeypot | hidden | | Spam |

**Submit:** POST `/api/inquiry` with `type: "Free lot check"` (add it to `TYPES` in `functions/api/inquiry.js`), and the message built from the fields plus `anSource()`. The email goes to the inquiry inbox; no contact details are shown on the page.

**Thank-you state:** "Got it. An architect will review your lot and send your summary within 2–3 business days. While you wait, see what your budget can build →" (links to `/try-it-free`, so Test B leads also try the app).

---

## 5. Behind the page (operations)

Per Playbook Page 07, Offer B:
- **Reviewed by hand** until it's automated. **Weekly capacity cap:** [VERIFY number with Sarah], for example 10 a week. Over the cap, the reply says "within 5 business days".
- **Reviewer:** [VERIFY who] reviews each lot; Sarah signs off the template.
- **Summary template:** one page, same headings as "What you get". Stored in Drive under the lead's name.
- **Outside CA and FL:** an auto-reply: "We're starting in California and Florida. We'll let you know when we review lots in your state. Meanwhile, see what your budget can build →".
- **Later:** a parcel and zoning data feed (Regrid + Zoneomics, or a FutureLot white-label) pre-fills the review so the architect only checks and writes. See `differentiator-strategy.md`, section 5.

---

## 6. Ads that point here

Three hooks × CTA B (static images first; only winners become video). Meta primary text under 125 characters, headline under 40.

| Hook | Primary text | Headline |
|---|---|---|
| Taxes on empty land | Still paying taxes on empty land? An architect will tell you what it can hold, free. | Free lot check by an architect |
| Allowed to build | Don't know what you're allowed to build? Send your lot. Get a one-page answer in 2–3 days. | What can your land hold? |
| Budget that doubled | Everyone's heard about the budget that doubled. Know what your lot needs before you spend. | Know before you build |

**Google Search** (CA and FL): what can I build on my land · lot feasibility · setback requirements [county] · can I build an ADU on my lot · build a house on my land. Final URL: `https://www.autonodwell.com/lot-check`.

---

## 7. Measurement and decision

| Metric | Target | Source |
|---|---|---|
| Cost per lead (CPL) | ≤ $90 | Ads + inquiry emails |
| Cost per warm lead | ≤ $120 | Warm = owns land in CA/FL + valid contact + lot-check request + stated goal |
| Speed to lead | < 5 minutes | Inquiry timestamp → first contact |
| Lead → architect call booked | Compare A vs. B | GoHighLevel stage |
| Review time per lot | CA vs. FL | Reviewer log |

Every number is split by state (CA vs. FL) and by hook.

**Decision rule at the Feb 13 readout:**
- If B's cost per warm lead beats A's by 20% or more, move to 50/50 for Flight 2 and fund the data feed.
- If it's within 20%, keep 70/30 and test new hooks.
- If B loses, or reviews exceed capacity, pause B and fold the lot check into A as the next step after the estimate.

---

## 8. Build checklist

- [ ] Sarah approves the copy, the capacity cap, the reviewer and the summary template
- [ ] Add the `#page-lot-check` article to `website/index.html` (same structure and styles as `#page-try-it-free`)
- [ ] Add `lot-check` to `site-meta.json` (noindex) and the router `PATHS`; add it to the pop-up block list
- [ ] Add `"Free lot check"` to `TYPES` in `functions/api/inquiry.js`
- [ ] Build the form, thank-you state and out-of-area reply
- [ ] Test on desktop and mobile; submit a test lead and confirm the email arrives with `utm_*`/`gclid`
- [ ] Add the Google Ads or GA4 conversion tag (consent-gated) for "lot-check request"
- [ ] Mirror to `benjipow/autonodwell`

## 9. Open questions for Sarah

1. Who reviews lot checks, and what's the weekly cap?
2. Do we promise 2–3 business days in ads, or only on the page?
3. Is the free 30-minute architect call staffed for both tests?
4. Founder facts: confirm one version of the years of experience and "over a thousand affordable homes".
