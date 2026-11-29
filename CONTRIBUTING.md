# Contributing

Thank you for helping. This script runs with a Confluence admin's API token
and changes pages, so every change is held to one rule: **it must never
lose or alter diagram text, and never touch anything outside the old
macros.**

## Reporting a problem

- Open an issue with the "Bug" template. Say which version (`git describe
  --tags`), which command, and what the script printed.
- **Never paste your API token, plan, report or log.** They hold page
  titles and diagram text. Describe the problem, or paste only lines you
  have checked.
- Security problems go privately to the address in
  [SECURITY.md](SECURITY.md), not to an issue.

## Asking for another macro

Use the "Macro not moved" template. What helps is the macro's name and the
names of its settings, as they appear in the page's storage format (••• →
Advanced details → View storage format), with the diagram text replaced by
a placeholder. A macro is added only when we can see how it stores its
text, and only when its text can be moved exactly.

## Changing the code

- No dependencies. The script uses Node's built-in modules only, so a
  reviewer can read all of it. A pull request that adds a dependency will
  not be merged.
- Every change comes with a test (`npm test`, Node 22 or later). Tests use
  the fake Confluence in `test/`; they never call a real site.
- A change to what is read, written or sent to Confluence also needs a run
  on a test site: dry run, apply, look and undo. Say in the pull request
  what you ran.
- Keep messages plain and specific: say what happened and what to do next.
- The network call lives in `src/confluence.js` only, to the `--site` given.
  Keep it that way.

## License

By contributing, you agree that your contribution is licensed under the
MIT license in [LICENSE](LICENSE).
