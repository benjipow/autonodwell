# Parcel and Zoning Data APIs: what to use while we build our own database

**Added:** December 1, 2026 · **Prepared by:** Benji Pow (with Claude) · **Playbook page:** New Page 13C (Brand OS Playbook 1.1)
**Status:** shortlist for the pilot. Prices are what each vendor published (or what was reported) as of Nov 29 – Dec 1, 2026. Confirm on each vendor's pricing page before signing anything.

## Why this exists

The free lot check, the app's "Your site" step and the permit package all need two things for any U.S. address:

1. **Parcel data:** the lot's boundary, size, parcel number (APN), owner and the county's land-use code.
2. **Zoning data:** the zoning district and its rules: setbacks, lot coverage, height, allowed uses, minimum lot size and ADU rules.

Autonodwell's own jurisdiction database is the long-term asset: every permit filed and every lot check reviewed feeds it (Page 06, "the data loop"). Until it exists, we rent the data. These are the options.

## The rules for using rented data

- **A licensed architect checks every lot.** Vendor zoning data is a starting point. It can be out of date or miss overlays. The free lot check stays human-reviewed (Offer B, Page 07).
- **Ask every vendor before signing:** (1) Can we **store** results in our database? (2) Can we **keep** them after we cancel? (3) Can we **show** the data to customers in the app? (4) Can we **combine** it with our own data? The answers decide whether rented data can seed the in-house database.
- **Save every lookup** with the vendor name, the vendor's parcel ID, the date and the raw response. Then we can switch vendors later, and our own data can replace theirs without changing the app.
- **One connection point in the app.** Vendors plug in where the app resolves location data today (`resolve_market()` in `api/app/services/estimate.py`). Swapping a vendor means changing that one adapter, not the screens.
- **Never present vendor data as a guarantee** on the site or in the app. Use "preliminary," the same as the estimate.

## Recommended starter stack (CA and FL pilot)

| Need | Use | Why | Approx. cost |
|---|---|---|---|
| Parcels | **Regrid** (self-serve API) | Nationwide, no sales call, free sandbox, pay as you grow | Monthly plan includes 2,000 parcel records; extra records $0.10 (Standard) or $0.15 (Premium). Base price: check regrid.com/api |
| Zoning rules | **Zoneomics** (Builder API) | Look up zoning and rules by address or map point; published prices | $284/month for 250 point lookups, then $1.50 each |
| Flood zones | **FEMA National Flood Hazard Layer** | Official and free; matters for Florida | Free |
| Pilot counties | **County and city GIS portals** | Free and the most current source for the exact counties we launch in | Free (staff time) |

**Estimated starting cost:** about $300–600 a month at pilot volume.
**Backup for parcel details:** Realie (has a free tier; paid tiers from $50/month).

## Full list

### A. Parcel data (lot lines, APN, owner, land use)

| Vendor | What it covers | Self-serve? | Published price | Notes |
|---|---|---|---|---|
| **Regrid** | Nationwide parcels (Standard and Premium schemas), building footprints, address search; optional standardized zoning add-on | Yes, monthly plans | Plans include 2,000 parcel records/month; overage $0.10 (Standard) / $0.15 (Premium) per record. Enterprise annual licenses above 10,000 records/month | 30-day free API sandbox. Zoning add-on comes from Zoneomics |
| **ReportAll USA** | 154M+ parcels in 3,100+ counties; parcel, tile and ArcGIS endpoints, GeoJSON output | Trial, then packages | Packages from $1,875 | 30-day free trial. Strong if we use ArcGIS |
| **Realie** | Property, parcel ID and lot details sourced from county records (3,100+ counties) | Yes | Free tier (25 requests/month); Tier 1 $50/month (1,250 requests); Tier 3 $350/month (30,000 requests) | Cheapest way to start. Check that parcel polygons are included in our tier |
| **ATTOM** | 158M+ properties: parcel boundaries, tax, sales, permits, assessor zoning use code | Yes | Basic Property API from $500/month | Assessor zoning use code only, not setbacks or rules. Good for property facts, not feasibility |
| **LandRecords.us** | Nationwide parcels plus zoning district details in some plans | Yes | See landrecords.us | Its own comparison claims cheaper bulk data than Regrid. Verify independently |
| **LightBox** | Parcels (SmartFabric), zoning, FEMA flood | Enterprise | Custom | Enterprise-grade. Later, if volume grows |

### B. Zoning data (district, setbacks, coverage, height, uses)

| Vendor | What it covers | Self-serve? | Published price | Notes |
|---|---|---|---|---|
| **Zoneomics** | Zoning district, permitted uses and standardized controls by address, point or area, US and Canada; permits API | Yes | Builder plan $284/month: 250 point lookups ($1.50 each after), 25,000 map tiles, 1,000 permit credits. Higher tiers add parking and conditional controls | The data behind Regrid's zoning add-on. Free API sandbox |
| **Regrid Standardized Zoning** | Zoning attached to Regrid parcels: 1,000+ counties, 6,300+ municipalities; setbacks, FAR, coverage, permitted uses, ordinance link | Add-on | Contact Regrid | Updated monthly. One vendor for parcels and zoning |
| **Buildability.us** | Address-level buildability and ADU checks: setbacks, height, parking, local ADU rules | Yes | API $299/month (50 calls/day), $649/month (500 calls/day); bulk $999–$24,999/month | Closest to the homeowner question "what can I build here?" |
| **Gridics** | Parcel-level zoning and calculated by-right development capacity; used by municipalities | Enterprise | Custom | Strong where covered; city-by-city coverage |
| **LightBox Zoning** | Parcel-level zoning for the top 50 metro areas, linked to LightBox parcels | Enterprise | Custom | Released quarterly |
| **Cotality (formerly CoreLogic) Zoning Data** | Setbacks, FAR, lot coverage, height, density, max buildable sq ft, max units | Enterprise | Custom | Most "feasibility-ready" fields; enterprise pricing |
| **FutureLot** | AI-parsed municipal bylaws with expert review; powers the Massachusetts ADU Wizard | No public API found | Contact | A competitor and a possible white-label partner for the lot check. It doesn't name its data suppliers |

### C. Free public sources

| Source | What it gives | Notes |
|---|---|---|
| **National Zoning Atlas** | Standardized zoning-district rules (allowed housing types, lot sizes, height caps) for covered states and regions; GeoJSON and CSV downloads | Free, nonprofit. Coverage is partial and labeled informational only. Good for checking a vendor's numbers |
| **FEMA National Flood Hazard Layer** | Flood zones and base flood elevations through a public ArcGIS REST service | Free. Use for every Florida lot |
| **County and city open-data portals** (ArcGIS REST, data.gov) | Parcels and zoning districts straight from the source | Free but one portal per county, in different formats. Use for the pilot counties first |
| **U.S. Census Geocoder** | Turns an address into coordinates and Census geography | Free |
| **USGS elevation services** | Ground elevation at a point (slope and site work) | Free |
| **Microsoft US Building Footprints** | Outlines of existing buildings | Free, open license. Shows what's already on the lot |

## From rented to owned: how the in-house database grows

1. **Pilot:** rented APIs plus the architect's review. Store every lookup and every correction the architect makes.
2. **Pilot counties:** load the free county GIS data for the CA and FL launch counties directly. Compare it against the vendor's data.
3. **Every permit filed:** record the jurisdiction's actual requirements, plan-check comments, fees and timelines. This is data no vendor has (Page 06, Measurement: "Plan-check rounds and days to permit, by jurisdiction").
4. **Switch county by county:** once our own data covers a county and matches the architect's reviews, stop paying for vendor lookups there.

## Open decisions

- [CONFIRM] Which vendor contracts allow storing and reusing data (ask before signing).
- [CONFIRM] The pilot counties in California and Florida, so we can check each vendor's coverage there first.
- [CONFIRM] Budget owner: data costs go on Benji's monthly invoice to Sarah, like other tools.

## Sources (checked Nov 29 – Dec 1, 2026)

- Regrid: support.regrid.com/api, support.regrid.com/reference/plan-options, support.regrid.com/parcel-data/zoning
- Zoneomics: zoneomics.com/pricing/zoning-data-apis, zoneomics.com/api-documentation
- Buildability.us: buildability.us/llms.txt
- ReportAll USA: reportallusa.com/parcel-data-api
- Realie: docs.realie.ai/api-reference/pricing
- ATTOM: attomdata.com/solutions/delivery/property-data-api/pricing
- LandRecords.us: landrecords.us
- LightBox: lightbox.document360.io/docs/zoning-overview
- Gridics: gridics.com
- Cotality: cotality.com/products/zoning-data
- National Zoning Atlas: zoningatlas.org/about, statezoningatlasdata.s3.amazonaws.com
- FEMA NFHL: hazards.fema.gov/femaportal/resources/flood_map_svc.htm
- FutureLot: futurelot.com, capterra.com/p/10046918/FutureLot
