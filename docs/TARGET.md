# The target macro: what the script writes

This is the open description of the one macro this script writes: **PlantUML
Diagram**, a macro of the Marketplace app *Mermaid, PlantUML & OpenAPI
Diagrams for Confluence* (Eriksen Labs). It is written down so you can check
the script's output by hand, and so the old macros' diagram text never
depends on code you cannot read. Anyone can read a page that holds this
macro with the Confluence REST API and take the diagram text out of it.

## Where the code is

`src/target.js` is the only file that knows the target. The rest of the
script uses six things from it:

| From `src/target.js` | Used by | For |
|---|---|---|
| `buildMacro(text, target)` | `src/plan.js` | the storage XML of one new macro |
| `findTargetMacros(storage)` | `src/plan.js` | reading new macros back, to check every save |
| `targetFromReference(storage, id)` | `src/run.js` | `--reference-page`: the key read from a page you made |
| `DEFAULT_TARGET` | `src/run.js` | the key in Atlassian's normal cloud |
| `KEY_RE`, `cloudOfKey(key)` | `src/run.js` | refusing any key that is not this app's |

The rules for the *old* macros are in `src/rules.js`, and the page rewrite
and its checks are in `src/plan.js`. Neither knows how the target is stored.
A second target would be a second module with the same six exports and an
option to choose it. No second target exists today.

## The stored form

Confluence stores a Forge macro as an `ac:adf-extension`. It holds the
macro's node and a fallback copy of the same node:

```xml
<ac:adf-extension>
  <ac:adf-node type="extension">
    <ac:adf-attribute key="extension-key">APP_ID/ENV_ID/static/plantuml-diagram</ac:adf-attribute>
    <ac:adf-attribute key="extension-type">com.atlassian.ecosystem</ac:adf-attribute>
    <ac:adf-attribute key="parameters">
      <ac:adf-parameter key="local-id">RANDOM_UUID</ac:adf-parameter>
      <ac:adf-parameter key="extension-id">ari:cloud:ecosystem::extension/APP_ID/ENV_ID/static/plantuml-diagram</ac:adf-parameter>
      <ac:adf-parameter key="extension-title">PlantUML Diagram</ac:adf-parameter>
      <ac:adf-parameter key="layout">extension</ac:adf-parameter>
      <ac:adf-parameter key="forge-environment">PRODUCTION</ac:adf-parameter>
      <ac:adf-parameter key="guest-params">
        <ac:adf-parameter key="source">DIAGRAM TEXT, XML-escaped</ac:adf-parameter>
        <ac:adf-parameter key="lang">plantuml</ac:adf-parameter>
        <ac:adf-parameter key="theme">auto</ac:adf-parameter>
        <ac:adf-parameter key="size">auto</ac:adf-parameter>
      </ac:adf-parameter>
    </ac:adf-attribute>
    <ac:adf-attribute key="text">PlantUML Diagram</ac:adf-attribute>
    <ac:adf-attribute key="layout">default</ac:adf-attribute>
    <ac:adf-attribute key="local-id">RANDOM_UUID</ac:adf-attribute>
  </ac:adf-node>
  <ac:adf-fallback><!-- the same ac:adf-node again --></ac:adf-fallback>
</ac:adf-extension>
```

(Shown indented here; the script writes it on one line.)

- **The key** is `APP_ID/ENV_ID/static/plantuml-diagram`. The app ID differs
  in each Atlassian cloud, and the script accepts only these three:

  | Cloud | App ID |
  |---|---|
  | Atlassian cloud | `42490490-9dd5-4eb8-8d52-5801665c460a` |
  | Atlassian Isolated Cloud | `c607ed76-ebea-40b9-a3fc-2a368de9d10e` |
  | Atlassian Government Cloud | `6063c21a-73cc-48a6-a305-094b27732f76` |

  On `atlassian.net`, without `--reference-page`, it uses the normal cloud's
  production key, `42490490-…/bb107a45-10e6-4725-8d3b-d33f28325771`. With
  `--reference-page`, it copies the key and environment from a macro you
  inserted yourself.
- **`source`** is the old macro's diagram text, character for character. It
  is escaped for XML (`&amp;`, `&lt;`, `&gt;`, `&quot;`), and a carriage
  return is written as `&#13;` so it reads back as itself.
- **`lang`** is always `plantuml`. **`theme`** and **`size`** are the
  editor's defaults, `auto`. The editor adds a saved picture the first time
  someone opens the diagram and saves; until then the macro draws the text
  live.
- **`local-id`** is a new random UUID per macro. The change log records it,
  and undo uses it to recognize the macros this run wrote.

This form was read from a page saved by the macro's own editor on a
development site on 23 November 2026, and the script's output was drawn by
the macro on that site (see TESTING.md).

## How the script checks what it wrote

After each save it reads the page back and checks, with the same parser:

- each new macro is there, with its `local-id`, the expected key and the
  exact text;
- every other macro on the page is unchanged;
- every character outside the new macros is as it was.

## Display settings of the old macros

The old macros had display settings that the PlantUML Diagram macro has no
place for. The macro's saved settings are `source`, `theme`, `size`, `alt`,
`look`, `layout`, `lang`, an edit history and the saved picture (read in
the app's source on
30 November 2026). None of them is a title, an alignment or a border, so the
script carries none of these over. The dry run's report lists, for every
macro, the settings left behind.

| Old setting | Why it is not carried over |
|---|---|
| `title` (avono) | The new macro shows no title. Its nearest setting, `alt`, is alternative text: read by screen readers and used in exports, but not shown on the page. Moving a visible title there would hide it, so the script does not do it. Writing the title into the page beside the macro would change text outside the macro, which the script never does. If you need the title, add it as a heading or a caption above the diagram. |
| `align` (avono) | The new macro has no alignment. Its `size` setting (auto, fit or actual) sets how large the diagram is drawn, not where. |
| `border` (avono) | The new macro has no border. |
| `format` (avono), `imageType` (PowerPlantUML) | PNG or SVG output: the new macro always draws in the browser, so there is nothing to choose. |
| `exportName`, `atlassian-macro-output-type`, `debug` (avono) | Export and debugging settings with no counterpart. |
| `type` (avono), `language` (PowerPlantUML) | Not lost: they decide whether a macro moves. A diagram type the macro does not draw is left alone. |

If a future version of the macro gets a title or an alignment setting, this
table and `src/target.js` will change together, with a test.
