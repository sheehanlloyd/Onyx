# Lodvane

Preliminary research, not legal clearance.

Date of all checks: 2026-12-01 (round two). Nothing was registered, reserved or purchased. Availability can change at any time.

**Verdict: SURVIVES. No same-name product found; GitHub handle and every registry unclaimed; .dev, .app, .sh, .io and .com all appear unregistered.**

## The name

Coined from "lode" (as in lodestone, the stone that points the way, and a vein of ore worth testing) and "vane" (a weather vane: an instrument that reads and shows a direction). The product reads what the model proposes and shows which way it points before anything is accepted. It keeps the dark-stone lineage of the current name. Length: 7 letters, two syllables (LOD-vane, short "o" as in "lodge"). As a command and bundle name: `lodvane`.

## Web search for collisions

Tool: web search (US index). Queries and results:

- Query: `"Lodvane"`
  Result: Nothing named Lodvane was returned. Nearest results: "Lodvar" (a minor character in a video game), "Lootvina" (a village), "Ložane" (a settlement). None is software.
- Query: `"lodvane" OR "dubvet" OR "lodvet" OR "vetlode" OR "lydvane" trademark OR software OR AI`
  Result: no page mentions the name (see Trademarks).

Web search alone missed several small projects in round one; the GitHub and registry lookups below are the stronger evidence.

Collisions found (all sources): none by exact name.

## GitHub

`gh api users/<handle>` returns the account type when the handle is taken and 404 when it is unclaimed. Read-only. An empty search result means no repository matched.

```text
gh api users/lodvane => 404 Not Found
gh api users/lodvane-editor => 404 Not Found
gh api users/lodvaneeditor => 404 Not Found
gh api users/getlodvane => 404 Not Found
gh api users/lodvanehq => 404 Not Found
gh api users/lodvane-dev => 404 Not Found
gh search repos lodvane --sort stars --limit 5 =>
```

## Package registries

HTTP status of a read-only GET (200 means the name is taken, 404 means no package by that name). crates.io was queried with the User-Agent `name-research`.

```text
npm https://registry.npmjs.org/lodvane => 404
pypi https://pypi.org/pypi/lodvane/json => 404
crates https://crates.io/api/v1/crates/lodvane => 404
brew formula https://formulae.brew.sh/api/formula/lodvane.json => 404
brew cask https://formulae.brew.sh/api/cask/lodvane.json => 404
```

## App stores

iTunes Search API: `https://itunes.apple.com/search?term=lodvane&entity=macSoftware&limit=5` and the same with `entity=software`. The API returns fuzzy matches, so most rows are not same-name apps.

```text
itunes entity=macSoftware =>
  resultCount 0
itunes entity=software =>
  resultCount 0
```

## Domains

Method: RDAP at the registry (Verisign for .com, Google Registry for .dev and .app, Identity Digital for .io and .sh) plus `dig +short NS <domain>`. HTTP 200 means registered; 404 means the registry has no record. A control lookup of the nonsense name `qxzvwlk` returned 404 on every endpoint the same day, and names screened in the same session (for example `vetta.dev`, `proba.com`) returned 200, so the endpoints were answering.

A 404 with no nameservers means the domain **appears unregistered**. It does not mean it is purchasable at standard price: premium pricing, reserved names and registrar holds are only visible at a registrar checkout, which was not started.

```text
lodvane.dev | https://pubapi.registry.google/rdap/domain/lodvane.dev => 404  | dig NS: none
lodvane.app | https://pubapi.registry.google/rdap/domain/lodvane.app => 404  | dig NS: none
lodvane.sh | https://rdap.identitydigital.services/rdap/domain/lodvane.sh => 404  | dig NS: none
lodvane.io | https://rdap.identitydigital.services/rdap/domain/lodvane.io => 404  | dig NS: none
lodvane.com | https://rdap.verisign.com/com/v1/domain/lodvane.com => 404  | dig NS: none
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

- Pronunciation: a listener who knows the "lode" pun may write "Lodevane"; heard as said (LOD-vane), it spells as written.
- The meaning needs a one-line explanation; "lode" and "vane" are both uncommon words.
- Trademark registers were not queried directly.
- Domains "appear unregistered" by RDAP and DNS only; price is unknown.
