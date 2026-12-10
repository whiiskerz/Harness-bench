# Wiring Studio parity roadmap

This is an independent Loomwright implementation plan based on publicly documented Wiring Studio workflows. Do not copy Wiring Studio source code, proprietary assets, or exact UI implementation. Preserve Loomwright's existing project JSON and browser-storage compatibility.

## Product goal

Make Loomwright a practical, manufacturer-oriented harness engineering workspace. The physical layout, electrical netlist, pin assignments, parts inventory, cut list, and build instructions must be derived from one project model.

## Existing capabilities to preserve

- Schematic and physical formboard views, with cross-selection.
- Tap-to-wire cavity assignment and searchable connection list.
- Custom connector housings and circular MS3476 61-contact face graphics.
- MS3476 pin-contact and socket-contact catalog entries.
- Material assignments, wire groups, coverings, service loops, sections, and measured physical branches.
- BOM/export, project vault, import/export, and existing E90 / MaxxECU demonstration projects.
- Existing tests and project file/storage compatibility.

## Phase 0 — model and correctness audit

1. Trace the current project schema and all read/write paths before changing it.
2. Map existing connector, cavity, wire, run, physical branch, material, mate, and BOM models.
3. Verify the MS3476 insert label sequence and face orientation against manufacturer drawings before treating geometry or contact data as fabrication-authoritative.
4. Model housing/interface gender separately from pin/socket contact gender. A part suffix or contact style must not silently imply the mating shell style.
5. Add regression fixtures for existing LS E90, MaxxECU flying-lead, Deutsch, and MS3476 projects.

## Phase 1 — engineering-grade parts library

- Searchable, editable library with manufacturer, manufacturer part number, family/series, category, description, source, verification status, price, and datasheet reference.
- Connector housings/inserts, contacts by size and wire range, wire seals, cavity plugs, backshells, strain reliefs, adapters, boots, splices, ring terminals, wire, multicore cable, shielding, braid, heat shrink, labels, ties, and grommets.
- Connector definitions carry cavity count, cavity labels/order, face geometry, keying/orientation, contact compatibility, and mating-interface metadata.
- MS3476A24-61 pin and socket contact variants; compatible mating housing/receptacle variants as separately verified catalog parts. Do not invent part numbers or ratings.
- User parts and manufacturer-sourced parts remain distinguishable; unknown values stay explicitly TBD.

## Phase 2 — connector and pin configuration workstation

For every cavity, support:
- cavity label and description/function;
- assigned circuit/network;
- wire part, gauge, base color and stripe;
- contact, wire seal, or cavity plug;
- destination connector and cavity;
- termination notes, review state, and source/verification state.

Support bulk assignment, fill-down, swap/move, duplicate-cavity checks, empty-cavity review, and pinout table export. A mating pair is an interface relationship, not an electrical wire; wires continue through corresponding cavities only when the mapping is explicitly defined and verified.

## Phase 3 — physical harness / loom model

A loom is a first-class physical assembly, not just a drawn line:
- named trunk and branch segments with measured length, diameter, and route;
- explicit membership of selected conductors/cables;
- split/breakout nodes and branch topology;
- covering stack (inner heat shrink, braid, DR-25, corrugated tube, etc.), material, color, and size;
- boots, backshells, grommets, labels, ties, service loops, and transition lengths;
- cable/wire cross-section and shield/twist relationships;
- manual wire selection when bundling; never silently bundle every unrouted wire.

Electrical connectivity and physical routing remain separate but linked. Changing a drawing route must not silently alter electrical endpoints or measured cut lengths.

## Phase 4 — derived manufacturing outputs

Calculate from the same model:
- BOM with quantities, manufacturer P/Ns, unit costs, and TBD/verification flags;
- wire cut list with source/destination cavities, color, gauge, measured route length, service-loop allowance, and cut allowance;
- loom/covering cut schedule, breakout schedule, contact/seal schedule, and connector pinout sheets;
- assembly checklist and revision snapshots;
- PDF drawing pack plus CSV/XLSX schedules and portable project JSON.

Never fabricate a measured length from canvas geometry. Mark missing dimensions and unverified specifications as TBD.

## Phase 5 — design checks and release

Add checks for incompatible contacts/wire gauges, missing seals/plugs, duplicate cavity use, unmated interfaces, unassigned cavities, unsupported contact styles, missing wire properties, unmeasured runs, incomplete coverings, shield termination issues, and unverified mate mappings. Findings must link to the affected component, cavity, wire, or loom.

## UX principles

- Keep the editor usable on iPad touch as well as desktop.
- Make the core workflow obvious: place parts → assign cavities → connect wires → select wires into looms → define breakouts and coverings → measure → review → export.
- Keep schematic, layout, pin configuration, parts, BOM, and cut list synchronized.
- Preserve existing projects through versioned migrations and regression tests.
- Clearly label estimates, proposals, and unverified supplier data; never present them as confirmed fabrication instructions.

## Delivery order

1. Audit current data model and tests; document gaps.
2. Finish MS3476 connector/contact/mating metadata and pin configuration.
3. Implement selective loom membership and physical breakout topology.
4. Derive BOM and cut schedules from loom membership and verified library parts.
5. Add design-rule checks, release snapshots, and manufacturer export polish.
