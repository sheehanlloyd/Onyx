# Lydvane

Preliminary research, not legal clearance.

Date of all checks: 2026-12-01 (round two). Nothing was registered, reserved or purchased. Availability can change at any time.

**Verdict: SURVIVES. No same-name product found; GitHub handle and every registry unclaimed; .dev, .app, .sh, .io and .com all appear unregistered.**

## The name

Coined from "Lydian stone" (the touchstone, the root of the round-one survivor "lydstone") and "vane". Length: 7 letters, two syllables (LID-vane). As a command: `lydvane`.

## Web search for collisions

Tool: web search (US index). Queries and results:

- Query: `"Lydvane"`
  Result: Nothing named Lydvane was returned. Nearest results: Scandinavian "lyd" words (sound), the lake Lygne, the constructed language Lydnevi.
- Query: `"lodvane" OR "dubvet" OR "lodvet" OR "vetlode" OR "lydvane" trademark OR software OR AI`
  Result: no page mentions the name (see Trademarks).

Web search alone missed several small projects in round one; the GitHub and registry lookups below are the stronger evidence.

Collisions found (all sources): none by exact name.

## GitHub

`gh api users/<handle>` returns the account type when the handle is taken and 404 when it is unclaimed. Read-only. An empty search result means no repository matched.

```text
gh api users/lydvane => 404 Not Found
gh api users/lydvane-editor => 404 Not Found
gh api users/lydvaneeditor => 404 Not Found
gh api users/getlydvane => 404 Not Found
gh api users/lydvanehq => 404 Not Found
gh api users/lydvane-dev => 404 Not Found
gh search repos lydvane --sort stars --limit 5 =>
```

## Package registries

HTTP status of a read-only GET (200 means the name is taken, 404 means no package by that name). crates.io was queried with the User-Agent `name-research`.

```text
npm https://registry.npmjs.org/lydvane => 404
pypi https://pypi.org/pypi/lydvane/json => 404
crates https://crates.io/api/v1/crates/lydvane => 404
brew formula https://formulae.brew.sh/api/formula/lydvane.json => 404
brew cask https://formulae.brew.sh/api/cask/lydvane.json => 404
```

## App stores

iTunes Search API: `https://itunes.apple.com/search?term=lydvane&entity=macSoftware&limit=5` and the same with `entity=software`. The API returns fuzzy matches, so most rows are not same-name apps.

```text
itunes entity=macSoftware =>
  resultCount 0
itunes entity=software =>
  resultCount 1
  - ליצ י lychee | Wedup ltd | Photo & Video
```

## Domains

Method: RDAP at the registry (Verisign for .com, Google Registry for .dev and .app, Identity Digital for .io and .sh) plus `dig +short NS <domain>`. HTTP 200 means registered; 404 means the registry has no record. A control lookup of the nonsense name `qxzvwlk` returned 404 on every endpoint the same day, and names screened in the same session (for example `vetta.dev`, `proba.com`) returned 200, so the endpoints were answering.

A 404 with no nameservers means the domain **appears unregistered**. It does not mean it is purchasable at standard price: premium pricing, reserved names and registrar holds are only visible at a registrar checkout, which was not started.

```text
lydvane.dev | https://pubapi.registry.google/rdap/domain/lydvane.dev => 404  | dig NS: none
lydvane.app | https://pubapi.registry.google/rdap/domain/lydvane.app => 404  | dig NS: none
lydvane.sh | https://rdap.identitydigital.services/rdap/domain/lydvane.sh => 404  | dig NS: none
lydvane.io | https://rdap.identitydigital.services/rdap/domain/lydvane.io => 404  | dig NS: none
lydvane.com | https://rdap.verisign.com/com/v1/domain/lydvane.com => 404  | dig NS: none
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

- Spelling after one hearing: "lid-vane" is likely to be written "Lidvane".
- Shares the "Lyd-" root and touchstone meaning with "Lydite", a coding-agent tool disqualified in round one (see lydite.md).
- "Lyd" means "sound" in Danish and Norwegian.
- Trademark registers were not queried directly.
