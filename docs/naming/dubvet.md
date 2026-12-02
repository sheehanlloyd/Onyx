# Dubvet

Preliminary research, not legal clearance.

Date of all checks: 2026-12-01 (round two). Nothing was registered, reserved or purchased. Availability can change at any time.

**Verdict: SURVIVES. No same-name product found; GitHub handle and every registry unclaimed; .dev, .app, .sh, .io and .com all appear unregistered.**

## The name

Coined from "dubitare" (Latin, to doubt; the root of the round-one survivor "dubitant") and "vet" (to examine before accepting). States the product's stance most directly: doubt the model, then vet its output. Length: 6 letters, two syllables (DUB-vet). As a command: `dubvet`.

## Web search for collisions

Tool: web search (US index). Queries and results:

- Query: `"Dubvet"`
  Result: Nothing named Dubvet was returned. Nearest results: "Huvet" (an animal-health company), "Dubovec" and "Dubivtsi" (villages), a nightclub named Duvet.
- Query: `"lodvane" OR "dubvet" OR "lodvet" OR "vetlode" OR "lydvane" trademark OR software OR AI`
  Result: no page mentions the name (see Trademarks).

Web search alone missed several small projects in round one; the GitHub and registry lookups below are the stronger evidence.

Collisions found (all sources): none by exact name.

## GitHub

`gh api users/<handle>` returns the account type when the handle is taken and 404 when it is unclaimed. Read-only. An empty search result means no repository matched.

```text
gh api users/dubvet => 404 Not Found
gh api users/dubvet-editor => 404 Not Found
gh api users/dubveteditor => 404 Not Found
gh api users/getdubvet => 404 Not Found
gh api users/dubvethq => 404 Not Found
gh api users/dubvet-dev => 404 Not Found
gh search repos dubvet --sort stars --limit 5 =>
```

## Package registries

HTTP status of a read-only GET (200 means the name is taken, 404 means no package by that name). crates.io was queried with the User-Agent `name-research`.

```text
npm https://registry.npmjs.org/dubvet => 404
pypi https://pypi.org/pypi/dubvet/json => 404
crates https://crates.io/api/v1/crates/dubvet => 404
brew formula https://formulae.brew.sh/api/formula/dubvet.json => 404
brew cask https://formulae.brew.sh/api/cask/dubvet.json => 404
```

## App stores

iTunes Search API: `https://itunes.apple.com/search?term=dubvet&entity=macSoftware&limit=5` and the same with `entity=software`. The API returns fuzzy matches, so most rows are not same-name apps.

```text
itunes entity=macSoftware =>
  resultCount 0
itunes entity=software =>
  resultCount 4
  - CityVet | NTX -CityVet Group, PLLC | Medical
  - TurboVets | TurboVets, Inc. | Lifestyle
  - EVECC 2026 | Partners in Congress Organisation B.V. | Social Networking
  - Zomedica | Zomedica Inc | Medical
```

## Domains

Method: RDAP at the registry (Verisign for .com, Google Registry for .dev and .app, Identity Digital for .io and .sh) plus `dig +short NS <domain>`. HTTP 200 means registered; 404 means the registry has no record. A control lookup of the nonsense name `qxzvwlk` returned 404 on every endpoint the same day, and names screened in the same session (for example `vetta.dev`, `proba.com`) returned 200, so the endpoints were answering.

A 404 with no nameservers means the domain **appears unregistered**. It does not mean it is purchasable at standard price: premium pricing, reserved names and registrar holds are only visible at a registrar checkout, which was not started.

```text
dubvet.dev | https://pubapi.registry.google/rdap/domain/dubvet.dev => 404  | dig NS: none
dubvet.app | https://pubapi.registry.google/rdap/domain/dubvet.app => 404  | dig NS: none
dubvet.sh | https://rdap.identitydigital.services/rdap/domain/dubvet.sh => 404  | dig NS: none
dubvet.io | https://rdap.identitydigital.services/rdap/domain/dubvet.io => 404  | dig NS: none
dubvet.com | https://rdap.verisign.com/com/v1/domain/dubvet.com => 404  | dig NS: none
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

- "Vet" reads as veterinary in American English: the App Store search for the name returned only veterinary apps, and the trademark web search returned many "VET" software marks for veterinary products (VETNIO, VETDX, VETLOOP). A reader may take it for animal-health software.
- "Dub" also means audio dubbing, a crowded AI category (the screening search for "dubly" returned large AI dubbing projects).
- Shares the "dub-" root with the pending DUBIUS mark noted in dubitant.md.
- Trademark registers were not queried directly.
