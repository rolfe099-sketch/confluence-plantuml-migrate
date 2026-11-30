# Changelog

Each release is a git tag. Review the code at that tag and run that tag.

## 0.3.0

**Fixed**

- **A page the account cannot edit no longer blocks the whole migration.**
  Before, such a page stopped every apply, and every new dry run planned it
  again. Now the stop names the page and says nothing was written to it,
  and the new `--skip-page ID` option leaves it out of a dry run or an
  apply. The log records a save Confluence refused, so undo no longer asks
  you to check that page by hand.
- **A page deleted or restricted between the search and the read** no
  longer stops the dry run. It is noted in the report, and the dry run goes
  on.
- **README:** it said alignment could be set in the new macro's editor. The
  PlantUML Diagram macro has no alignment setting; the README now says so.

**Tested**

- Nine simulated scenarios for large runs that go wrong halfway, against a
  fake Confluence, among them: a 1,000-page space, rate limiting through a 200-page
  apply, a connection lost during a save, a restricted page, undo after a
  stopped run, and 40 macros on one page. Listed in the README under
  "Tested scenarios". 70 tests.

**Documentation**

- `docs/TARGET.md`: an open description of the macro the script writes, the
  code boundary around it, and why each old display setting is left behind.
  A test keeps it in step with the code.
- README: "Which situation are you in?", project status, a least-privilege
  account, a safe first run, and how to verify that the npm package matches
  the git tag.

Nothing changed in what the script writes to a page.

## 0.2.0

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
