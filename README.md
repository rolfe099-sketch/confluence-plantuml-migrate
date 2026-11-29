# confluence-plantuml-migrate

**Fix "Unknown macro: 'plantuml'" and "Error loading the extension!" on
Confluence Cloud pages after a Data Center or Server to Cloud migration, in
bulk, with the diagram text kept exactly.**

[![test](https://github.com/rolfe099-sketch/confluence-plantuml-migrate/actions/workflows/test.yml/badge.svg)](https://github.com/rolfe099-sketch/confluence-plantuml-migrate/actions/workflows/test.yml)
MIT license · no dependencies · Node.js 22 or later · Windows, macOS and Linux

## Is this your problem?

- **You moved Confluence from Data Center or Server to Cloud**, for example
  with the Confluence Cloud Migration Assistant, and where a PlantUML
  diagram used to be, the page now shows a gray box: **Unknown macro:
  'plantuml'**, or **Error loading the extension!** The Data Center app,
  PlantUML for Confluence by avono, has no Cloud version, so nothing draws
  the macro.
- **Or you are already on Cloud** with PowerPlantUML or PlantUML SVG for
  Confluence, two PlantUML apps built on Atlassian Connect, and want to move
  their diagrams off Connect, which Atlassian is phasing out.

In both cases the diagram text is usually still in the page: edit the page
and it is inside the box, or open ••• → Advanced details → View storage
format. If the box is empty, the text did not come across, and this script
cannot bring it back; it lists such macros and leaves them alone.

A free, open-source command-line script for Confluence Cloud administrators.
It finds pages with old PlantUML macros (whether or not another app still
draws them) and moves each one into the **PlantUML Diagram** macro of the
Marketplace app *Mermaid, PlantUML & OpenAPI Diagrams for Confluence*
(Eriksen Labs). The diagram text is kept exactly, character for character.

You run it yourself, on your own computer, with your own API token. The app
itself never reads or changes your pages and asks for no permission to do
so. This script does the writing, with your account, and only when you tell
it to.

> **Read this first.**
> - It changes Confluence pages. Run the dry run, read its report, and try
>   it on one test space before any real one.
> - If another installed app still draws these macros, moving them replaces
>   a working diagram with ours.
> - Every change is a normal page save, so Confluence keeps the earlier
>   version, and you can restore it with this script's `--undo` or by hand
>   from the page history. Each save adds a version, with your account as
>   its editor and "PlantUML macro move" as its note.
> - Apply only a plan, and undo only a log, that this script wrote on your
>   machine.
> - Review and run a tagged release (see Releases), not whatever the main
>   branch holds that day.
> - It is provided as is, without warranty (see [LICENSE](LICENSE)).

**At a glance** (details in [Before you start](#before-you-start)):

```
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --space DOCS
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --apply --plan plantuml-migrate-<time>/plan.json
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --undo plantuml-migrate-<time>/changes-<time>.jsonl
```

The first is a dry run that writes a report and a plan and changes nothing.
It plans at most 25 pages unless you give `--limit`; run it again afterward
to find more.
The second applies that plan. The third undoes it.

**Other ways to fix it.** For a few dozen diagrams, copying each one by hand
into any Cloud PlantUML macro is quick, and you see every diagram as you
go. Some Cloud PlantUML apps include their own converter; read the
documentation of the app you are considering. This script is for many pages,
when you want a tool you can read, run yourself and then delete. It moves
macros into one app's macro, so it suits you only if you choose that app.
The [step-by-step guide](https://eriksenlabs.com/guides/plantuml-unknown-macro-confluence-cloud)
covers all three ways.

## What it moves

It moves only these exact macro names, and only when the diagram text is in
the macro's body:

| Old macro name | From | Moved when |
|---|---|---|
| `plantuml` | PlantUML for Confluence by avono, on pages moved from Data Center | `type` is absent, `uml` or `plantuml` |
| `power-plant-uml-macro` | PowerPlantUML (Skylab Ventures), on Connect | the `uml`, `url` and `encodedUML` settings are empty, and `language` is absent, `plantuml` or `uml` |
| `plantuml-svg` | PlantUML SVG for Confluence (Grovr), on Connect | `remoteurl` is empty |

- **avono's `plantuml`:** the rules come from pages migrated from Data
  Center that we built and tested.
- **The two Connect macros:** the rules come from each app's public
  descriptor. We have not installed those apps, and the script has not been
  run on pages they made. Try one page first.

**Left alone, listed in the report and never changed:**

- any other macro, including other PlantUML macros such as `plantumlrender`
  and the macros of other apps;
- a macro whose text is somewhere else: in a setting, compressed, at a web
  address or in a file;
- ditaa, Graphviz (dot) and the other diagram types the PlantUML Diagram
  macro does not draw;
- text wrapped in old `{plantuml}` wiki tags. Kept exactly, the new macro
  cannot draw it, so move those by hand without the tags;
- an empty macro, a macro with a setting the script does not know, and
  anything it cannot read with certainty.

**What carries over:** the diagram text. **What does not:** the old macro's
display settings (title, alignment, format and border). The report lists
them for each macro. If you need alignment, set it in the new macro's
editor.

## What it never does

- **It changes nothing outside the old macros.** It sends Confluence a page
  in which only the old macros are replaced; every other character is the
  same, and it checks this before saving.
- **It checks every save.** After saving, it reads the page back and checks:
  - each new macro holds its exact text;
  - every other macro is unchanged;
  - every character outside the new macros is as it was before.

  If a check fails, it stops. That page is already saved, so undo it.
- **It sends nothing anywhere except to the address you give with `--site`.**
  - There is no telemetry and no update check.
  - It has no dependencies. The code in `bin/` and `src/` is all of it, and
    it uses only Node's built-in `crypto`, `fs` and `path`.
- **It writes macros only with the Eriksen Labs app's key.** It writes them
  with that app's key in Atlassian's cloud, Isolated Cloud or Government
  Cloud, and refuses any other key.
- **It never takes the token on the command line.** It never prints the
  token and never writes it to the plan, the report or the log.
- **It never writes to Confluence during a dry run.**

## What the files contain

- **`report.md`:** the full text of every diagram found, and page titles,
  including from restricted pages.
- **`plan.json` and the log:** page ids and titles.

The script creates the folder and the files for your user only (on
systems that honor file modes). Keep them to yourself and delete them when
you are done. Don't send them to us or anyone else. If you write to us,
describe the problem, or send only lines you have checked.

`--verbose` prints the whole report, diagram text included, to the
terminal.

## Before you start

1. **Install the app** that provides the PlantUML Diagram macro on your
   site. It is on the Atlassian Marketplace as *Mermaid, PlantUML & OpenAPI
   Diagrams for Confluence*. Moved macros draw only where it is installed.
2. **Install Node.js 22 or later.** Check with `node --version`. Tested with
   Node 24.
3. **Create an Atlassian API token** for an account that can view and edit
   the pages, at
   <https://id.atlassian.com/manage-profile/security/api-tokens> ("Create
   API token").
   - Use a classic token, and give it a short expiry.
   - The token can do anything the account can do, across Atlassian
     products. Treat it like a password and revoke it when you are done.
4. **Get the script.** Download a tagged release from this repository, or
   clone it:

   ```
   git clone --branch v0.2.0 https://github.com/rolfe099-sketch/confluence-plantuml-migrate.git
   cd confluence-plantuml-migrate
   ```

   There is nothing to install. `npm test` runs the tests if you want to.

   Or run the same release from npm, with its version written out, so you
   run the version you reviewed:

   ```
   npx confluence-plantuml-migrate@0.2.0 --help
   ```

   With npx, write `npx confluence-plantuml-migrate@0.2.0` wherever this
   README writes `node bin/confluence-plantuml-migrate.js`. The npm package
   holds the same `bin/` and `src/` files as the tag, and no dependencies.
5. **Set the two environment variables** in the terminal you will use.

   PowerShell:

   ```powershell
   $env:CONFLUENCE_EMAIL = "you@example.com"
   $env:CONFLUENCE_API_TOKEN = [Net.NetworkCredential]::new('', (Read-Host -AsSecureString 'API token')).Password
   ```

   macOS or Linux:

   ```sh
   export CONFLUENCE_EMAIL=you@example.com
   read -rs CONFLUENCE_API_TOKEN && export CONFLUENCE_API_TOKEN
   ```

   When you are done, remove them with `Remove-Item Env:CONFLUENCE_API_TOKEN`
   or `unset CONFLUENCE_API_TOKEN`.

## Step 1: dry run

```
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --space DOCS
```

It searches the space for the three macro names, reads each page, and
writes two files in a new folder, `plantuml-migrate-<time>`:

- **`report.md`:** every page and every old macro found. For each macro it
  shows the exact storage-format XML **before** and **after**, or the reason
  the macro is left alone.
- **`plan.json`:** what the apply step will do, page by page, with each
  page's version. The dry run prints its SHA-256.

Nothing is written to Confluence. Read the report.

Useful options:

| Option | What it does |
|---|---|
| `--page 123456` | only that page; repeat it for more pages |
| `--macro plantuml` | only that old macro; repeat it for more |
| `--limit 10` | stop after 10 pages that would change (the default is 25) |
| `--all-spaces` | every space the account can see, instead of `--space` |

## Step 2: apply

```
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --apply --plan plantuml-migrate-<time>/plan.json
```

It prints the plan's SHA-256, then does exactly what the plan says, one
page at a time:

1. It reads the page again. If anyone saved it since the dry run, the run
   **stops**, and nothing is written to that page.
2. It writes a line to the log. Then it saves the page as a new version,
   numbered from the version it read, so Confluence refuses the save if the
   page changed in that moment.
3. It reads the page back and checks it.
4. It waits two seconds (`--pause`) and goes on to the next page.

It applies the whole plan; `--limit N` applies only its first N pages.
It **stops at the first problem** of any kind. Pages are saved as minor
edits, so watchers are not notified; `--notify` notifies them.

The log, `changes-<time>.jsonl`, sits next to the plan. For each page it
records:

- the page id and title;
- the version before and after;
- each macro moved: its name, a SHA-256 of its text, and the new macro's id.

Keep the log: undo needs it.

## Step 3: look

Open a few pages. Each moved diagram draws from its text. The macro saves a
picture of itself the next time someone opens it in the editor and saves
the page. Until then:

- the page and PDF export draw the diagram live;
- Word export and email show the text as a code block.

## Undo

```
node bin/confluence-plantuml-migrate.js --site https://your-site.atlassian.net --undo plantuml-migrate-<time>/changes-<time>.jsonl
```

Without `--apply`, this is a dry run: it lists each page it would restore.

With `--apply`, it saves the content of each page's version before the move,
as a new version. Before writing anything, it checks every page:

- **A page edited after the move, deleted, or no longer holding the macros
  this run saved:** nothing is written to any page. Add `--skip-edited` to
  restore the other pages and leave those pages for you to restore by hand
  from their page history.
- **A run cut off while saving a page:** if the page holds the new macros
  that the log names, the script restores it. Otherwise it lists the page
  for you to check.

Undo depends on page history. If your site's retention rules trim old
versions, restore those pages by hand, or not at all.

## If it stops

Every stop prints what happened. The common ones:

- **HTTP 401:** Confluence did not accept the email and token. Check that
  `CONFLUENCE_EMAIL` is the account that made the token, that the token
  has not expired, and that it is an API token *without* scopes. Tokens with
  scopes work only through `api.atlassian.com`, not your site's address.
- **HTTP 403 or 404 on a page:** the account cannot see or edit that page,
  for example because of page restrictions.
- **"network error (fetch failed: ENOTFOUND …)":** the host name in
  `--site` was not found. Check the address.
- **"network error" with a certificate code, ECONNREFUSED or a timeout:**
  often a company proxy. See the next section.
- **"was edited since the dry run":** someone saved the page after your dry
  run. Nothing was written to it. Run the dry run again: it finds the pages
  that still have old macros.

## Behind a company proxy

Node does not use your system's proxy settings by itself. The two settings
below need a recent Node release; tested with Node 24.12. Check yours with
`node --version`, and on Node 22 update to its latest release first.

- **To go through a proxy,** set `NODE_USE_ENV_PROXY=1` and `HTTPS_PROXY`
  (for example `http://proxy.example.com:8080`) in the same terminal. The
  requests, token included, then travel through that proxy to your site.
- **If the proxy inspects TLS** and the run stops with a certificate error,
  add `--use-system-ca` so Node trusts your company's certificates, as your
  browser does:
  `node --use-system-ca bin/confluence-plantuml-migrate.js …`. Or point
  `NODE_EXTRA_CA_CERTS` at your company's root certificate file. With npx,
  set `NODE_OPTIONS=--use-system-ca` in the terminal instead.

## Other clouds

Outside `atlassian.net`, for example in Atlassian Government Cloud, add a
reference page. Do the same whenever you want to be certain of the macro's
key.

1. Insert one PlantUML Diagram macro on any page, and save the page.
2. Give that page's id to the dry run:

   ```
   node bin/confluence-plantuml-migrate.js --site https://your-site.example --space DOCS --reference-page 123456
   ```

The new macros then carry the key of the app installed on your site. On
`atlassian.net` without a reference page, the script uses the key of the
app's production version in Atlassian's normal cloud.

Not tested on Isolated Cloud or Government Cloud. Run the dry run and one
test page first, and tell us what you see.

## Limits and known behavior

- **Very large diagrams** move whole. The PlantUML Diagram macro does not
  draw a diagram larger than 16,384 pixels on a side. It says so on the
  page, as it would for the same text pasted by hand.
- **`!include` lines** move as text. The macro does not fetch files or web
  addresses, so those diagrams will not draw as before.
- **A macro inside a paragraph** becomes a diagram on its own line, between
  the paragraph's two halves.
- **Only pages are searched.** Blog posts are not.
- **Search uses Confluence's index.** A page saved in the last few minutes
  may not be found yet; `--page` reads a page directly.
- **Pages someone is editing** with unpublished changes were not tested. Ask
  people to publish or close their edits first.
- **Page restrictions apply.** A page the account cannot edit stops the run
  with an error from Confluence.
- **Retries:**
  - When Confluence asks it to slow down (HTTP 429), it waits and asks
    again.
  - When a read gets HTTP 503, it asks again.
  - Any other error stops the run, including a 503 on a save.
- **It uses Confluence's REST API:** v2 to read, and v1 to search and to
  save as a minor edit. Tested on 23 November 2026.

## How it was tested

- **Unit tests:** 57 (`npm test`), run on Linux, macOS and Windows with
  Node 22 and 24 on every change. The fixtures are written from avono's
  real storage format and, for the two Connect macros, from their public
  descriptors. Details are in [TESTING.md](TESTING.md).
- **End to end, on our development Confluence Cloud site:** a dry run,
  apply, the page view, and undo, on test pages built from avono's storage
  format and on hand-made pages for the Connect macro names.
  - A page edited between the dry run and the apply stopped the run before
    any write.
  - Confluence refused a stale save with 409.
  - Undo restored every page to its original storage, byte for byte.
- **With an API token:** on 24 November 2026, a dry run, apply and undo
  ran on one test page of the same site, signed in with a classic API
  token. The page was checked after the save, and undo restored it.

## Questions

**Can I run it on Data Center, before the migration?** No. It works on
Confluence Cloud pages, after the move, through Confluence Cloud's REST API.

**Does it send my diagrams anywhere?** No. It talks only to the site you
give with `--site`. There is no telemetry, and Eriksen Labs never sees your
pages, plans or logs.

**Do I need to buy the app first?** You need the app installed for the
moved macros to draw. Its prices, including its free tier, are on its
[Marketplace listing](https://marketplace.atlassian.com/apps/2223387997).
Run the dry run first: it needs no app and shows what would change.

**My old macro has another name, or the script left it alone.** The report
says why for each macro. If you think it should be moved, open an issue
with the "Macro not moved" template: it asks for the macro's name and
setting names, never your diagram text.

**Does it work in Isolated Cloud or Government Cloud?** It is written for
them (see [Other clouds](#other-clouds)) but not yet tested there.

## Help and contributing

- **A bug or a question:** open an issue. Never paste your token, plans,
  reports or logs: they hold page titles and diagram text.
- **A security problem:** report it privately, as [SECURITY.md](SECURITY.md)
  describes.
- **A change to the code:** see [CONTRIBUTING.md](CONTRIBUTING.md).

## Releases

Each release is a git tag, such as `v0.2.0`, with notes on the
[Releases page](https://github.com/rolfe099-sketch/confluence-plantuml-migrate/releases)
and in [CHANGELOG.md](CHANGELOG.md). Review the code at that tag and run
that tag.

## Security

To report a security problem, see [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).

The names avono, PowerPlantUML, PlantUML SVG for Confluence and their
makers are used only to identify the macros this script reads. This project
is not affiliated with them.
