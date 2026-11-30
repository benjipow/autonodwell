/** Step 01 place field: what the person typed, and which ZIP (if any) prices the design. */

export type LocationInputType = 'listing_link' | 'zip' | 'address_or_place'

export type ParsedLocation = {
  type: LocationInputType | null
  zip: string | null
}

const LISTING_HOSTS = ['zillow.com', 'redfin.com', 'realtor.com', 'trulia.com', 'homes.com']

const STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
])

const ZPID = /\d+_zpid/gi
const STATE_ZIP = /(?:^|[^A-Za-z])([A-Za-z]{2})[ _-](\d{5})(?!\d)/g
const STANDALONE_ZIP = /(?<!\d)(\d{5})(?!\d)/g
/** "12345 Main St" — a street number at the start, not a ZIP. */
const LEADING_STREET = /^(\d{5}) +[A-Za-z]/

function isListingLink(text: string): boolean {
  if (/https?:\/\//i.test(text) || /\bwww\./i.test(text)) return true
  const lower = text.toLowerCase()
  return LISTING_HOSTS.some((host) => lower.includes(host))
}

function lastStateZip(text: string): string | null {
  let found: string | null = null
  for (const match of text.matchAll(STATE_ZIP)) {
    if (STATES.has(match[1].toUpperCase())) found = match[2]
  }
  return found
}

/** Prefer a ZIP after a state abbreviation, otherwise the last standalone 5-digit number. */
function extractZip(text: string): string | null {
  const trimmed = text.trim()
  const cleaned = trimmed.replace(ZPID, ' ')
  const fromState = lastStateZip(cleaned)
  if (fromState) return fromState
  const skipStreet = LEADING_STREET.test(trimmed)
  let last: string | null = null
  for (const match of cleaned.matchAll(STANDALONE_ZIP)) {
    if (skipStreet && match.index === 0) continue
    last = match[1]
  }
  return last
}

export function parseLocationInput(raw: string): ParsedLocation {
  const text = raw.trim()
  if (!text) return { type: null, zip: null }
  if (/^\d{5}$/.test(text)) return { type: 'zip', zip: text }
  return {
    type: isListingLink(text) ? 'listing_link' : 'address_or_place',
    zip: extractZip(text),
  }
}
