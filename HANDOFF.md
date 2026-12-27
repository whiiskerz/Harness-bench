# Handoff: first five minutes + manufacturer export

Branch: feature/first-five-minutes. Test: tests/first-five-minutes-browser.cjs (iPad 1024x768 touch, reloads, downloads PDF + CSV).

## New on the main canvas
- Blank project shows "Add your first connector": search, chips (RACE pigtails, bulkhead, injector, coil), "My own housing" (P/N + cavity labels).
- Connector panel: Name + Housing P/N + Duplicate (INJ1 -> INJ2). Cavity search (J4, AIN 4). Run wire. Continue from mate (bulkhead other side, or DT mate).
- Step bar: Place, Make wires, Bundle into loom, Breakout + measure, Export for manufacturer.
- Tap a cable run -> "Cable run: length + breakout".
- Export for manufacturer (header + tab): drawing PDF + wire CSV. Lengths = user-entered only (wire length = sum of entered run lengths, else TBD). Unknown P/N, AWG, color, unverified mate mapping go to the TBD list.

## Needs manufacturer confirmation (TBD)
- Injector and coil housings (inj2, coil3) have no part numbers or pin functions yet.
- DT mate cavity mapping assumed 1:1. MaxxECU Molex numbers.

## Not done
- Select several wires and bundle only those (Bundle currently routes every unrouted wire).
- PDF drawing labels can overlap on very short runs.
- Parts library expansion, splice action, circuit test, Loomwright rename/logo/docs.

## v0.32.0-library (universal dashboard + parts library)
- `wireforge-library.js` (`WF_LIB`): 12 part categories (`catOf`, `search`), personal library in localStorage key `wfPersonalLib`, cavity text parser (`A=Function` per line or commas), generic templates (parts + cable runs only; no wires/lengths invented).
- Studio start screen is a dashboard: Blank, Open (vault), Import project, Import CSV, Templates, Demos. Header `Home` button reopens it on any project.
- Parts panel and start screen both search by text + category. Custom parts (name, category, optional P/N, cavities with functions) can be saved to "My library" and are copied into the project (`S.wfCustom`) when placed.
- "Wiring and cable" and "Harness protection" categories have no catalog parts yet (wire specs live in the wire editor).
- Test: `tests/dashboard-library-browser.cjs` (chained in workspace-smoke).

## v0.33.0-loomwright
- Renamed to Loomwright (title, header, logo mark, favicon, exports, README/docs). Storage keys, `wireforge-*` filenames and project JSON compatibility are unchanged; the Pages URL is unchanged.
- Tap wire (rail button): tap connector, tap source cavity, tap second connector, tap destination cavity. Works on any part incl. custom. Highlights, dashed preview, duplicate-cavity lock, continuous wiring, color/AWG suggested from cavity function (marked unverified). Quick wire remains.
- Materials library (`WF_LIB.MATERIALS`, personal `wfPersonalMats`): wire families, cable types, coverings, boots, grommets, ties, labels. Cards assign to selected wire(s), run, or connector, or add to the BOM (`S.wfExtras`). Ratings are intentionally TBD.
- Sections (`S.wfSections`): user groups of connectors/branch points with zoom, focus, isolate, show all.
- Generic connector graphic from cavity count for custom/generated housings, front/rear view toggle (`node.rear`).
- Service loops (`segment.loop`, added to cut length) and per-run expand/collapse of conductors (`expanded`/`collapsed`).
- Tests: tap-wire, sections-materials, loom-graphics browser tests (chained in workspace-smoke).

## v0.35.0-views (harness.design-style views + canvas tools)
- Tabs follow harness.design: Schematic (wiring sheet), Layout (formboard), Parts (BOM), Connections (new searchable wire table; tap a row to find it in Layout), plus 3D, Cut list, Export.
- On-canvas cavity cards for Tap wire (toggle "Use cavity lists" for the panel). Tools button (bottom right): routing mode (manual/auto/angled), Tidy layout, zoom to selection, snap + guides, multi-select with align/space, fold/hide panels, full screen.
- Routing is geometry only: waypoints (`segment.pts`), per-run `route`, project `routeMode`. Tests prove wires and measured lengths are unchanged by routing/tidy on blank, relay template, HD30 and LS demos.
- Looks: DR-25/braid/split loom skins, heat-shrink transition caps, exposed fanned conductors, shield and twist drawing, service loops counted once.
- Not done vs harness.design: split-screen schematic+layout, revisions/snapshots, share links, xlsx wiring table, title blocks in PDF, parts catalog search.

## v0.36.0-split
- New "Split" tab button: Schematic (left) + Layout (right). Tap a part or wire in the schematic to select/zoom it in Layout; selecting in Layout highlights it in the schematic (`splitHighlight`).
- Test: tests/split-view-browser.cjs (chained in workspace-smoke).
- Not done yet: revisions/snapshots, share links, xlsx wiring table, PDF title blocks, catalog search, visual restyle. Side inspector is wide in split view (use Tools > hide panels).

## v0.37.0-lead
- New parts `mxsho_a` / `mxsho_b`: MaxxECU Race flying lead per the Shoayer supplier sheet (housings 643203311 / 643193211), 48 + 32 leads with supplier color, gauge and circuit. Data in index.html (`WF_SHOAYER`); status "supplier". SHIELDED leads = multi-core shielded cable, core colors/gauge not stated.
- Sheet discrepancy: two copies of the sheet differ on A19 (E3) and A30 (H2); filled copy used.
- Demo "MaxxECU flying lead / bulkhead" (`loadFlyingLeadDemo`): 38 engine-bay circuits cross an HD30 plug, grouped injectors / ignition / throttle motor / sensors / trigger / knock / wideband / CAN; EGT, spare I/O unused (restorable); 12V ECU, shield GND and engine grounds stay off the bulkhead. PROPOSED, nothing approved. Lengths 450 mm placeholder (needs measuring).
- Test: tests/flying-lead-browser.cjs (chained).

## v0.38.0-circ
- New parts `ms3476_61s` (female sockets) and `ms3476_61p` (male pins): MS3476A24-61 plug kits, 61 x size 20, MIL-STD-1669 labels A-Z, a-z, AA-PP (I/O/Q/l skipped). Labels and face geometry (wireforge-ms3476.js) taken from the harness.design Parts Catalog; verify against the Amphenol/MIL drawing before commercial release. Circular face graphic with `data-cav-i` per contact (tap-wire overlay works).
- Not yet: MS3474 wall receptacle, backshell/contacts/seals, per-contact sizes.
- wiring.studio parity plan (docs read in chunks): see below.

## v0.59.0-layers
- Branch inspector: stackable covering layers (outer to inner, add/up/down/remove), TE/Raychem DR-25 sizes 1/8 to 3/4 (-0 black; recovered sizes TBD), harness tape, corrugated conduit. `s.layers[]`, `s.sleeve` = outer layer (canvas draws outer only), BOM counts inner layers at run length.
- Cross-section is now concentric lay (1, 6, 12 ...) with per-ring CW/CCW flip (`s.lay`).
- MS3476 61S/61P are `fam:'bulk'` with `mateWith` each other.
- Test: tests/layers-browser.cjs.
- Next: dark Actions panel, notes, pinout tables, dark canvas, connector pictures for MaxxECU LS harness devices.

## v0.60.0-sleeve
- Covered runs (DR-25, heat-shrink, etc.) now draw as thick glossy black sleeve with shine, dark lower edge, and the covering name + length printed along the sleeve (wiring.studio style). Uncovered runs unchanged.
- Next: dark Actions panel (Place on canvas / Notes / View toggles), pinout tables beside connectors, xlsx export, connector pictures.

## v0.61.0-theme
- New `loomwright-theme.css` (graphite workspace, blue accent, rounded floating pills, blueprint-grid canvas).
- New right-side Actions panel on the Layout view (Place on canvas / Layout / View toggles / Export), collapsible via `actionsToggle`. Only wired to existing actions; Notes and Ring Term. are not built yet and are intentionally absent.

## v0.62.0-notes
- Notes: Actions panel -> Add Note / Add Numbered Note (prompt text). Attaches a leader line + flag dot to the selected or nearest connector. Tap a note to edit or delete (clear text). Show Notes toggle. Stored in `graph.notes`. Notes cannot be dragged yet; Ring Term. still not built.

## v0.63.0-ui2
- UI 2 pass: `loomwright-ui2.css` (loaded last) retokens the whole app: graphite + indigo accent, Inter, flat panels, no teal glow, new logo tile, indigo nav rail. Pure CSS; no feature changes. Next UI phases: rebuild Overview as a project home, dark canvas mode, pinout tables beside connectors, icon sidebar.

## v0.64.0-parts-lay
- Part images: Part inspector -> Upload photo / Paste image link. Canvas flood-fills the plain background to transparent, crops, scales to 360px, stores as `part.wfImg` {href,w,h,cleaned}. Shows on the canvas instead of the drawn symbol; "Use drawn symbol" reverts. Pasted links need CORS; otherwise upload the file. No AI search (no backend).
- Laid bundles: run inspector -> "Laid bundle (concentric twist)" + lay-length ratio (default 12x, ASSUMED, edit from cable spec). Outer-ring wires get take-up sqrt(1+(pi/ratio)^2) (~+3.4% at 12x); centre wire straight. Cut length = run*take-up + service loop + 2*allowance + slack. Export wire `len` now uses the analyzed run so take-up is included. Default off, so existing numbers are unchanged.
- Tests: tests/lay-length.test.cjs, tests/part-image-browser.cjs.

## v0.65.0-3d-parts
- Uploaded/pasted connector photos are now lit like 3D parts: SVG specular bevel from a fixed top-left light + soft drop shadow (screen-space, so lighting is consistent at any cable angle). Rotate 90 / Flip buttons (`wfImg.rot`, `wfImg.flip`) orient the photo so its cable end faces the run. This is a lighting effect on a flat photo, not a real 3D model.
- Connector label is a stack like wiring.studio: bold name, housing P/N, description.
- Demo harness dropdown is parked invisibly (1px) unless URL contains `dev`; kept in DOM for tests. Dashboard demo section untouched.

## v0.66.0-views
- Five-view floating toolbar: Design, Wiring, 3D, BOM, Cutlist (with icons); Split / Connections / Export kept as a lighter secondary group after a divider. data-fb action names unchanged (design, studioWiring, orbit, studioBom, studioCuts).
- Sheets: bottom tab bar (tap active tab to rename, x to delete, + to add). Stored inside the graph (`otherSheets`, `sheetId`, `sheetName`, `sheetOrder`) so undo, vault and reload carry it. Parts get `wfSheet` once multiple sheets exist so each sheet only auto-places its own parts. Wires spanning sheets show as unrouted.
- Start screen restyled (Home): big Blank project card, demos demoted to "optional". Actions panel hidden on Home / empty project.
- Next: selection handles + rotate on connectors, curved boot exits, pinout tables, true blank-first launch.

## v0.67.0-handles
- Selected connector (Design view, select mode) shows a blue box with 4 corner handles and a rotate handle past the front face (`data-rot`). Drag to set `node.rotation` (Shift or snap = 15 degree steps); undoable (commit at drag start).
- Cable boot redrawn as a tapered glossy molded boot with ribs (was a flat sketch). Still driven by the `Cable boot part / label` field.
- Not done: corner handles are visual only (no resize); 90-degree elbow boots (need the cable attach point to move to the boot outlet); blank-first launch.

## v0.68.0-ls-connectors
- New group "LS engine: additional sensors and keypad" (flex3, press3, lsu42, cankey4) plus `CONN_DATA` that adds sourced part numbers/notes to existing oilp3, crank3g3/g4, cam3g3/g4, clt2, iat2, etb6, tps3.
- Sourced: GM 12059595 (3-way crank/cam, EFI Hardware); Aptiv 12162193 (CLT 2-way MP150.2) and 12162197 (IAT 2-way MP150); oil pressure GT150 3-way (vendor ref GM 13501882 / ACDelco PT2466); LSU 4.2 pinout from Bosch datasheet (1 IP/APE, 2 UN/RE, 3 VM/IPN, 4 H-, 5 H+, 6 IA/RT); flex fuel pinout from Michigan Motorsports (1 +12V sw, 2 GND, 3 signal); CAN set AT04-4P / TPA-AW4P / AT60-202-16141 (HP Tuners).
- Marked "verify": Gen IV crank, LS2/LS3 DBW 6-way, TPS 3-pin, flex-fuel connector P/N. Keypad pin numbers 1 to 4 are placeholders in the order CAN H, CAN L, switched 12V, GND.
- Retail SKUs (bmotorsports CONN-xxxx etc.) are references, not OEM numbers.

## v0.69.0-branches
- Branch points: trunk/branch tangents so fan-outs leave a junction smoothly (computeHints, curveBezier `tan`).
- Box select toggle (Actions > View) for touch; right-click / long-press menu with Group, Ungroup, Align, Clear.
- Drop a photo file or image link onto a connector to apply it (setPartImage).
- Not done: photo -> extruded 3D in orbit view (planned, client-side estimate only).
- Test: tests/branches-select-browser.cjs

## v0.70.0-parts-library
- Connector button (Actions panel / Parts rail) now opens an Add Connector dialog: name, description, main part, then tap canvas to place with that name.
- Library window: categories with counts, search, picture grid (own drawn pictures by family via pickerPic). Shielded 2/3/4 conductor cable materials added.
- Next: blank-first new project, one example harness on Home (8 injectors, 2 bank branches, one DT connector), 3D estimate from photo.
- Test: tests/add-connector-dialog-browser.cjs

## v0.71.0-example
- Home now shows one example project: 8 injectors, two banks, two branches each, one DT 12-way (loadInjectorExample). Also in the Demo dropdown.
- Other demos still reachable from Design actions and the dropdown.
- Test: tests/injector-example-browser.cjs

## v0.72.0-projects
- App opens on a Projects screen (search, New, Example 8 injectors, saved projects). The old Overview page is removed (showTab project redirects to Projects).
- New project saves the current one, then opens a blank Design canvas with a hint.
- Legacy .ds-first start card still exists in code (firstCard) but is no longer shown.
- Test: tests/projects-home-browser.cjs

## v0.73.0-photo-3d
- In the 3D view a connector with a photo gets an estimated solid: darkened copies of the photo stacked behind along the view depth (partImageMarkup orb arg). Estimate only, not a scan; a real image-to-3D model would need a paid AI server.
- Test: tests/photo-3d-browser.cjs

## v0.74.0-example-coils
- Example harness is now 8 injectors + 8 coils, Bank 1 (1/3/5/7) and Bank 2 (2/4/6/8) branches, one HD30 47-position connector, shared 12V/ground/low-ref splices. Bank sub-branches removed.

## v0.75.0-61pin-delete
- Example harness now uses the MS3476 61-pin connector with pin letters from the builder's own MaxxECU Gen2 Race sheet (serial 2634). Coil low ref is a TBD placeholder (sensor ground k).
- Projects screen: right-click (mouse) or long-press (touch) a saved project for Open / Delete. Empty autosave entries are hidden. WFPro now exports removeNamed.

## v0.80.0-fuse-relay-can
- New Eaton RTMR-class fuse/relay boards (rtmr3 = 15305-3-2-4, rtmr5 = 15305-5-2-4; titles from Waytek listings) with a drawn realistic body. Internal terminal map and fuse ratings are planning values, verify on the Eaton drawing.
- CAN hub 4/6-port now has realistic port art in Design view and in the library picker.
- Test: tests/power-can-parts-browser.cjs
- Pending: tidy ChatGPT LS bulkhead example layout; wire a fuse/relay board into the examples as the 12V source.

## v0.81.0-canhub-row
- CAN hub is now a 1xN row of DTM 4-way ports, each with the standard pinout CAN-H top-left, CAN-L bottom-left, VDD top-right, GND bottom-right (from builder pinout sheet). Pin ids renamed P#-H/L/VDD/GND (order unchanged).

## v0.82-ls-tidy
- 61-way LS example: PDB replaced by two Eaton 15305-3-2-4 boards (main relay board + switched fuse board), power trunk and ECU/cabin breakouts.
- One sensor ground from MaxxECU C1 H1 -> ECU-side parallel splice -> 61-way and shifter; engine-side splice feeds all sensors.
- New part `dtm4_shift` (DTM 4-way: DIN1, DIN2, sensor GND, spare). DIN1/DIN2 = C1 K3/K4 from the MaxxECU sheet. Pin order and DTM part number are proposed; verify.

## v0.83-single-example
- Only one example is shown to users: "8 injectors + 8 coils" (61-way LS example). The HD30 / dual-HD30 / generic starter demos are hidden from the picker and Design actions menu (loader code and `#dsDemoSelect` values kept for tests).
- The 5V and sensor-ground splices have no ring terminal. The only ring terminal in the example is the single engine-ground star -> rear-head stud.

## v0.84-splice-art
- Splice parts now draw as a crimp barrel, not a ring terminal. Ring terminals remain only on studs/ring parts.

## v0.85-power-checks
- Wire editor: Load (A) and Fuse (A). Export for manufacturer page (and BOM page): "Power budget and wire checks" table, total load through fuse/relay boards, 25% headroom, suggested main fuse from standard sizes.
- Ratings: SAE J1128 PVC primary wire 80C max-amps from US Plastic spec sheet NP3740 (18/16/14/12/10 AWG only = 13/15/17/25/30 A). Other gauges say "No source". Default derate 20% (engine bay, per Nassau National Cable guidance), editable (graph.derate).
- Load/fuse values are NOT filled in the example (no sourced currents).

## v0.86-connector-look
- Library tiles and picker pictures use a dark background. DT/DTM pictures: dark housing, orange wedgelock, cavity numbers, gloss and shadow. Weather-Pack/Metri-Pack style get a green seal.
- Still to do: per-shell HD30 pictures, terminal/wire-end finishes art.

## v0.87-part-icons
- Library window lists wire/cable/protection materials (reference only, picked in wire/branch panels) with pictures. New pictures: TXL/GXL/SXL/M22759, shielded 2/3/4 + generic, twisted pair, battery cable, coverings, injector (inj2), ignition coils (coil*/d510c), crank/cam sensors.
- Added generic DTM 2/3/4/6/8/12 and DTP 2/4 families (housing P/N verify). DTM art still the same as DT.
- Still no pictures for: relays, fuse boxes, ECUs, other sensors, Molex/Maven/HD30 variants.

## v0.88-vault-fix
- Project Vault limit 16 -> 40; when full, autosave drops the oldest empty/"Untitled" save instead of failing. Named projects are never dropped.

## v0.89-dt-side
- Canvas art for DT/DTM/DTP is now a side view: tapered black boot, grey shaded housing with latch arm and orange wedge tab. DTM drawn at 82%, DTP at 112%.

## v0.90-ring-terminal
- Ring terminal art (studs, ring parts): red insulated barrel, shaded silver ring, dark hole. Splices still draw as crimp barrels.

## v0.91 – cavity wire colours
- DT/DTM/DTP connector faces now show a dot per cavity, filled with the colour of the wire in it (empty = dark). `cavDots()` in `wireforge-formboard.js`.

## v0.92 – label spacing
- Part name / part number lines under connectors spaced 14px and moved down 4-5px to stop overlap.

## v0.93 – DTM / DTP art
- DTM: small flat latch tab. DTP: taller body with top and bottom latch bars. DT unchanged.

## v0.94 – elbow boots
- Boot field containing "90", "elbow", "right angle" or "angled" draws a 90-degree boot. Other names draw the straight boot.

## v0.95 – MaxxECU library pictures
- mxrace/mxpig/mxsho parts show an ECU case with a generic 4-row cavity grid. It is NOT the verified face layout (key/large cavities unsourced).

## v0.96 – engine connector art
- inj2/jpt2 (EV1-style plug with bail clip), d510c/coil4 (4-way coil plug), map3/oilp3/crank/cam/tps3/sens3 (3-way sealed plug). Hand-drawn from memory of the real shapes, NOT traced from photos or drawings. Cavity layout is illustrative.

## v0.97 – EV1 facts
- inj2 description now records sourced EV1/Jetronic facts (TE Junior Power Timer 2.8 mm, 20-16 AWG, seals, wire-lock clip). Source = retailer pages, not TE drawing; housing P/N still unverified.

## v0.98 – example boots
- LS example: ECU, MS3476 and HD30 connectors get a generic "90° overmolded elbow boot (type TBD)" so they draw as elbows.

## v0.99 – glossier loom
- Sleeved branches thicker (+6), stronger gloss; length label 13px bold with halo.

## v0.100 – plugs from user photos
- EV1 (elbow boot, steel bar), GM coil (grey latch, blue seal, cream body), crank (tan, purple seal), cam (black, purple seal, tan TPA), 48-pin orange latch. Shapes follow user photos; cavity order/keying still unverified. 48-pin cavity map still not readable from the photo.

## v0.101 – connector pinout tables
- pinoutSection(): per-connector table (cavity, function, colour, AWG, wire, goes-to) in Export, BOM and shop pages. Data from S.wires + T[t].pins. power-checks test asserts it.

## v0.102 – shielded cable cross-section
- Wire editor shows an SVG cross-section (jacket, shield, conductors in wire colours) for wires with wfShield. Mated-half follow and covering BOM already existed. tests/shield-section-browser.cjs added to smoke chain.

## v0.103 – full packet PDF
- Export PDF now also has Connector pinouts and Bill of materials tables (model.pins, model.bom). Button renamed "Download full packet PDF". tests/packet-pdf-browser.cjs added to smoke chain.

## v0.104 – connector shadow
- Connector art on the canvas gets a soft drop shadow (.fb-conn-art).

## v0.104 – DT/DTM/DTP polish
- Boot seal ribs and soft ground shadow on DT/DTM/DTP side art.

## v0.105 – molded breakout look + ROADMAP (one-stop harness shop)
- Breakout nodes now draw as a glossy black molded junction (was a teal ring).
### Roadmap (user goal: complete, professional, polished; nothing needed outside Loomwright)
1. Connector faces: true 48/32 Molex face (needs readable drawing), keyed faces, large cavities. Plug art for MAP/oil/TPS/relay/fuse (needs photos).
2. Branch/sub-harness: named sub-harnesses with own BOM + cut list; branch tapers/transitions; heat-shrink breakout boots with part numbers.
3. Terminals/seals/crimps: sourced contact-to-gauge table (needs TE/Deutsch contact catalog), crimp + seal BOM lines.
4. Deliverables: formboard drawing in PDF matching on-screen look, pinout tables (done), BOM (done), cut list (done), label sheet.
5. Verification: continuity/test sheet, voltage-drop check, revision compare.

## v0.106 – reports
- Export/BOM page and packet PDF gain: Voltage drop (wire only; copper ohm/kft from hyperphysics table; 3% limit is a Loomwright planning figure), Sub-harnesses (looms) summary, Wire label sheet, Continuity test sheet. Pinout "Function" falls back to the wire signal name.

## v0.107 – library opens with pictures
- Parts button now opens Add Connector with the picture library already open (no extra click). Tile descriptions clamp to 3 lines.

## v0.108 – power part pictures
- Library pictures for relays (4/5-pin, pigtails, boards), fuse boxes and inline holder, battery, studs, power block and ground buses. Pin order on the relay art is illustrative, not the ISO footprint. Pinout Function column falls back to wire signal name.

## v0.109 – Molex 48/32 plug art from photo
- ECU 48/32 plug redrawn from the user photo: black housing, cam lever, orange slider, 4 rows x 12/8 cavities. Cavity-to-pin order (letter=column, number=row) and the large 1.5 mm cavities are NOT verified; all cavities drawn the same size.

## v0.110 – design checks and terminal counts
- Export/BOM/PDF: Design checks (missing gauge/colour/length, open ends, cavities with >1 wire excluding MATE- and splice parts, parts without PN) and Terminals/seals/cavity plugs counts (plugs for DT-family only; no PNs set).
