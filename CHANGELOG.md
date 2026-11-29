# Changelog

Each release is a git tag. Review the code at that tag and run that tag.

## 0.2.0 (unreleased)

**Fixed**

- **Apply does the whole plan.** Before, an apply without `--limit` stopped
  after 25 pages of a longer plan (for example one made with `--limit 100`),
  and the rest could not be applied from the same plan. Now apply does every
  page of the plan unless you give `--limit`, and says before it starts when
  `--limit` leaves pages out. The dry run still stops after 25 pages that
  would change, unless you give `--limit`.

**Clearer messages**

- A network error now names its cause (for example `ENOTFOUND` for a host
  name that was not found, or a certificate code behind a company proxy) and
  what to check, instead of only "fetch failed".
- HTTP 401 now says to check `CONFLUENCE_EMAIL` and `CONFLUENCE_API_TOKEN`,
  and that the token must be an API token without scopes.

**Documentation and project**

- README: "If it stops" and "Behind a company proxy" sections.
- Tests run on Linux, macOS and Windows, with Node 22 and 24, on every push
  (GitHub Actions, with actions pinned to commit hashes). 57 tests.

Nothing changed in what the script reads, writes or sends to Confluence.

## 0.1.0 (24 November 2026)

First release: dry run with a report and a plan, apply with a check of
every save, and undo from the change log. Moves avono's `plantuml`,
PowerPlantUML's `power-plant-uml-macro` and Grovr's `plantuml-svg` into the
PlantUML Diagram macro.
