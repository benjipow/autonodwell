# Autonodwell Lean Agents

Five marketing agents, one shared rulebook, one Google Sheet. Each folder holds a `SKILL.md`
(house rules on top, then the agent's role). Load each as a Claude skill and run it as a
Claude scheduled task on the cadence below.

- **Benji** approves which agents run and reviews every draft first.
- **Sarah** approves anything public on the Friday Approve & Deploy list.
- **Agents draft only.** They never publish, send, spend, delete or change settings.

| Folder | Agent | Combines |
|---|---|---|
| `autonodwell-cmo/` | CMO | CMO, Performance Analyst, competitor watch |
| `autonodwell-editorial/` | Editorial | Editorial Lead, SEO & Topic Researcher, Blog Copywriter |
| `autonodwell-pr/` | PR | PR Research Assistant, Script Writer, Coordinator |
| `autonodwell-social/` | Social | Social Planner, Market Researcher, Script & Caption Writer |
| `autonodwell-creative/` | Creative | Social Designer, Ad Creative Designer |

`_shared/house-rules.md` is the single source for the house rules. If you change it, paste the
new version into the top of all five `SKILL.md` files.

## Files every agent reads
| File | Where |
|---|---|
| Brand OS Playbook | `brand/brand-os-playbook.md` (Arcitu/autonodwell-app, to be added) |
| Werkroom prompt library | Project: `Autonodwell Werkroom playbook.docx` |
| Sprint 1 Messaging Canvas | Project: `Sprint1 Messaging Canvas.pdf` |
| Competitor SWOT & positioning | Doc: *Autonodwell Competitor SWOT & Build Backward Positioning* |
| Brand kit | Brand kit artifact / `brand/brand-kit.md` |

## Task board: Google Sheet "Autonodwell Marketing Board"
1. **Board**: `ID · Created · Agent · Channel · Title · Angle · Stage · Due/Go-live · Draft link · Compliance (Pass/Fix) · Benji notes · Sarah decision (Approve/Edit/Kill) · Sarah notes · Live link · Result`
   Stages: `Brief → Drafting → Ready for Benji → Ready for Sarah → Approved → Scheduled → Live → Measured`
2. **Friday List** (CMO, each Friday) 3. **Scorecard** (one row per week)
4. **Competitor Watch** (one row per change) 5. **Sources** (every statistic, link, date checked)

Drive folders: `/Marketing/01 Briefs · 02 Blog · 03 PR · 04 Social · 05 Creative · 06 Reports`

## Schedule (7 scheduled tasks, Pacific time)
Morning runs start after 9am because scheduled tasks starting 6–9am PT can be delayed.

| Agent | When |
|---|---|
| CMO | Mon 9:10am (plan + scorecard), Fri 9:20am (Approve & Deploy list) |
| Editorial | Tue 9:40am |
| PR | Wed 9:40am |
| Social | Tue 10:10am, Thu 10:10am |
| Creative | Thu 1:10pm |

## Weekly rhythm
| Day | What happens | Who |
|---|---|---|
| Mon | Plan, scorecard, briefs, competitor watch | CMO agent |
| Tue | Blog work; social plan and scripts | Editorial, Social |
| Wed | Pitches, scripts, PR calendar | PR |
| Thu | Social scripts; designs and ads | Social, Creative |
| Thu pm | Review everything, fix or approve to "Ready for Sarah" | **Benji** |
| Fri | Approve & Deploy list | CMO agent → **Sarah** |
| Fri/Mon | Schedule approved items by hand (Meta Business Suite, LinkedIn, Metricool Free) | **Benji** |

## Launch checklist
- [ ] Create the Google Sheet and Drive folders under ops@
- [x] Create 5 skills, each with the house rules on top
- [ ] Connect Google Drive, Gmail (drafts), Google Calendar and Canva to Claude
- [ ] Create the 7 scheduled tasks
- [ ] Pilot 2 weeks: CMO, Editorial and Social first; add PR and Creative in week 2
- [ ] After the pilot: put Sarah's edit patterns back into the skill files and the Brand OS Playbook
- [ ] Reconnect the ad-results connector so the CMO can fill cost per lead
