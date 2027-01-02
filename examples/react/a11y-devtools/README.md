# React A11y Devtools example

Run the example from the repository root:

```sh
pnpm --filter @tanstack/react-devtools-a11y-example dev
```

The accessibility plugin is registered only in development builds. The page contains intentional accessibility issues for the plugin to report.

In development, the page also renders `A11yAuditFixture`, which has three violations with fixed test IDs so that a browser test always has the same findings to check:

- `image-alt`: an image without alternative text (`a11y-image-alt`)
- `button-name`: an icon-only button without an accessible name (`a11y-button-name`)
- `label`: an input without an associated label (`a11y-label`)

The fixture is intentionally invalid test content, not an accessibility pattern to copy. Browser extensions, environment differences, or future audit rules may report additional findings.

Check that the fixture still has these violations:

```sh
pnpm --filter @tanstack/react-devtools-a11y-example test:fixture
```
