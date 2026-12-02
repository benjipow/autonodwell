# Instructions for AI assistants working in this repo

## Brand rules (always apply)

Anything customer-facing — website copy, app UI text, emails, ads, social posts, decks, images, colors, fonts — must follow the Autonodwell brand:

1. Read [`brand/brand-kit.md`](brand/brand-kit.md) before writing copy or styling anything. It has the taglines, colors, fonts, voice, required disclaimers and the "never claim" list.
2. For strategy, audience or messaging questions, use [`brand/brand-os-playbook.md`](brand/brand-os-playbook.md). It is the source of truth.
3. Run the pre-publish checklist at the end of `brand-kit.md` before finishing customer-facing work.

The rules people most often break:

- Tagline A ("Home Design From What You Can Afford") is for ads, ad landing pages and the app; Tagline B ("Making the American Dream Buildable Again") is the website homepage headline (Sarah's decision; don't change it) and for PR, investor and founder content. Never both as headlines in one piece. No new taglines.
- Say "licensed architect", never "consultant", in customer copy.
- Say "estimate", never "quote". Show the estimate disclaimer wherever a cost or lot check appears.
- Sky-blue `#D7EFFF` background, Cassis `#351E28` headlines, Stake `#FF5C34` accent. Archivo, Newsreader, IBM Plex Mono. No cream backgrounds.
- Never claim completed pilots, lender approval, guaranteed prices or timelines, factory capacity, signed suppliers or customer deposits.
- No direct contact details on the site; contact goes through the inquiry form.
- Facts marked [VERIFY] (founder years, homes delivered, named partners) need Sarah's confirmation; don't publish them as fact.

Don't edit files in `brand/` unless asked to. If a request conflicts with the brand, say so and suggest an on-brand alternative.

## Repo layout

See `README.md`. `website/` is the marketing site (deploys to Cloudflare on push to `main`); `web/` and `api/` are the customer app.
