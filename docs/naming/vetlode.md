# Vetlode

Preliminary research, not legal clearance.

Date of all checks: 2026-12-01 (round two). Nothing was registered, reserved or purchased. Availability can change at any time.

**Verdict: SURVIVES. No same-name product found; GitHub handle and every registry unclaimed; .dev, .app, .sh, .io and .com all appear unregistered.**

## The name

Coined from "vet" and "lode": the vetted vein, what is left once the output has been examined. Length: 7 letters, two syllables (VET-lode). As a command: `vetlode`.

## Web search for collisions

Tool: web search (US index). Queries and results:

- Query: `"Vetlode"`
  Result: Nothing named Vetlode was returned. Nearest results: Norwegian "vetlide" and "vete", the town Vetluga, the river Vethbach.
- Query: `"lodvane" OR "dubvet" OR "lodvet" OR "vetlode" OR "lydvane" trademark OR software OR AI`
  Result: no page mentions the name (see Trademarks).

Web search alone missed several small projects in round one; the GitHub and registry lookups below are the stronger evidence.

Collisions found (all sources): none by exact name.

## GitHub

`gh api users/<handle>` returns the account type when the handle is taken and 404 when it is unclaimed. Read-only. An empty search result means no repository matched.

```text
gh api users/vetlode => 404 Not Found
gh api users/vetlode-editor => 404 Not Found
gh api users/vetlodeeditor => 404 Not Found
gh api users/getvetlode => 404 Not Found
gh api users/vetlodehq => 404 Not Found
gh api users/vetlode-dev => 404 Not Found
gh search repos vetlode --sort stars --limit 5 =>
```

## Package registries

HTTP status of a read-only GET (200 means the name is taken, 404 means no package by that name). crates.io was queried with the User-Agent `name-research`.

```text
npm https://registry.npmjs.org/vetlode => 404
pypi https://pypi.org/pypi/vetlode/json => 404
crates https://crates.io/api/v1/crates/vetlode => 404
brew formula https://formulae.brew.sh/api/formula/vetlode.json => 404
brew cask https://formulae.brew.sh/api/cask/vetlode.json => 404
```

## App stores

iTunes Search API: `https://itunes.apple.com/search?term=vetlode&entity=macSoftware&limit=5` and the same with `entity=software`. The API returns fuzzy matches, so most rows are not same-name apps.

```text
itunes entity=macSoftware =>
  resultCount 0
itunes entity=software =>
  resultCount 5
  - Vetster – Online Vets 24/7 | Vetster Inc. | Medical
  - Vetpocket | Vetpocket LLC | Medical
  - VetPrep - NAVLE® Study Program | XPrep Learning Solutions, Inc | Education
  - NAVC Events | EASTERN STATES VETERINARY ASSOCIATION, INC. | Productivity
  - Sploot Vets | PetHero, Inc. | Medical
```

## Domains

Method: RDAP at the registry (Verisign for .com, Google Registry for .dev and .app, Identity Digital for .io and .sh) plus `dig +short NS <domain>`. HTTP 200 means registered; 404 means the registry has no record. A control lookup of the nonsense name `qxzvwlk` returned 404 on every endpoint the same day, and names screened in the same session (for example `vetta.dev`, `proba.com`) returned 200, so the endpoints were answering.

A 404 with no nameservers means the domain **appears unregistered**. It does not mean it is purchasable at standard price: premium pricing, reserved names and registrar holds are only visible at a registrar checkout, which was not started.

```text
vetlode.dev | https://pubapi.registry.google/rdap/domain/vetlode.dev => 404  | dig NS: none
vetlode.app | https://pubapi.registry.google/rdap/domain/vetlode.app => 404  | dig NS: none
vetlode.sh | https://rdap.identitydigital.services/rdap/domain/vetlode.sh => 404  | dig NS: none
vetlode.io | https://rdap.identitydigital.services/rdap/domain/vetlode.io => 404  | dig NS: none
vetlode.com | https://rdap.verisign.com/com/v1/domain/vetlode.com => 404  | dig NS: none
```

## Trademarks

Web search: `"lodvane" OR "dubvet" OR "lodvet" OR "vetlode" OR "lydvane" trademark OR software OR AI`. No record for any of the five exact names surfaced. Results were "VET" marks for veterinary software (VETNIO, VETDX, VETLOOP, PETVET-AI, SCRIBBLEVET) and one "CODEVET" mark.

Direct register searches:

- USPTO Trademark Search (https://tmsearch.uspto.gov/): not checked: JavaScript application, returns no result data to a plain HTTP request (as in round one).
- EUIPO eSearch plus (https://euipo.europa.eu/eSearch/): not checked: same reason.
- WIPO Global Brand Database (https://branddb.wipo.int/): not checked: same reason.
- UK IPO trade mark search: not checked: CAPTCHA in round one; not attempted.

These four searches (Nice Classes 9 and 42, exact and similar marks) must be run by the owner or counsel. Nothing here is a clearance.

## Verdict

**SURVIVES. No same-name product found; GitHub handle and every registry unclaimed; .dev, .app, .sh, .io and .com all appear unregistered.**

Remaining risks:

- Heard once, it is easily written "vetload" or "vet load", which also reads as a veterinary or logistics term.
- "Vet" reads as veterinary in American English; the App Store search returned only veterinary apps.
- Trademark registers were not queried directly.
