# Branch protection for `main`

The CI workflow runs on every pull request into `main`. Branch protection makes those checks **required**, so a PR with an accessibility violation, lint error, failing test or broken build can't be merged.

1. On GitHub, open the repository → **Settings** → **Branches**.
2. Click **Add classic branch protection rule** and set the **Branch name pattern** to `main`.
3. Check **Require a pull request before merging** and set **Required approvals** to `1`.
4. Check **Require status checks to pass before merging** and **Require branches to be up to date before merging**. Search for and add **every** check below. A check only appears in the search after it has run once, for example on your first PR.

   | Status check | Blocks the merge when… |
   |---|---|
   | `build-and-audit` | Playwright + axe-core finds any WCAG 2.1 A/AA violation or keyboard regression on the production stack |
   | `Client · lint, test (incl. jest-axe), build` | ESLint (jsx-a11y), unit tests or the client build fail |
   | `Server · lint, typecheck, test, build` | ESLint, TypeScript, API tests or the server build fail |
   | `Docker Compose · health & networking (verify.sh)` | Any of the 15 stack checks fail |
   | `Lighthouse + axe-core (production build)` | Lighthouse scores drop below thresholds or `@axe-core/cli` reports violations |

5. Optional, recommended: check **Do not allow bypassing the above settings**, so admins follow the same rule.
6. Click **Create**.

> Require each check by name rather than chaining jobs with `needs:`. GitHub treats a *skipped* required check as passing.
>
> On a **private** repository, branch protection needs GitHub Pro, Team or Enterprise. On a free account, make the repository public or use a ruleset if your plan offers one.
