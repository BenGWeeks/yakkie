# Contributing to Yakkie

Start from main and open a focused pull request. Explain the problem, the user-visible change, how you tested it and any limitations. Include sanitised screenshots for visual changes. Use [SECURITY.md](SECURITY.md) for vulnerabilities.

Use a conventional PR title such as `feat(mobile): label speakers`. Accepted types include `feat`, `fix`, `docs`, `chore`, `refactor`, `perf`, `build`, `ci`, `test`, `style` and `revert`. Fill in the description, including tests.

## Local checks

Use Node.js 24, npm and Python 3 with pipx and FFmpeg 6.1 or newer. Run these commands from the project root.

```sh
npm ci --ignore-scripts
npm --prefix website ci --ignore-scripts
npm --prefix mobile ci --ignore-scripts
npx playwright install chromium webkit
npm run lint
npm run format
npm run privacy
npm run audit
npm test
npm run build
npm --prefix website run typecheck
npm run browser
npm run browser -- webkit
npm --prefix mobile run typecheck
(cd mobile && npx --no-install expo export --platform android --platform ios --max-workers 2)
pipx run --spec ruff==0.17.8 ruff check gateway --select E9,F
pipx run --spec bandit==1.9.4 bandit -q -r gateway -ll
python3 -m unittest discover -s gateway
pipx run --spec zizmor==1.33.1 zizmor --offline --min-severity medium .github/workflows
```

Run `npx prettier --write . "!mobile/android/**" "!mobile/ios/**"` to fix formatting. Linux browser tests may require Playwright system dependencies. Browser tests run against `website/out/`, so rebuild after source changes. Expo exports check JavaScript bundles. Also exercise audio changes on a physical device.

CI scans Git history with Gitleaks, runs ESLint security and React Hooks checks, audits each npm project for high and critical vulnerabilities, and checks Python and workflow security. A successful build publishes the static website as a short-lived review artifact. Deployment remains manual.

## Public repository rules

- Keep local configuration, personal names, home directories, network addresses, node identifiers, credentials, invoices, wallet data and private logs out of commits, issues and screenshots. Review staged changes and commit metadata before publishing.
- Use synthetic examples and intercepted requests. Never use real conversations, third-party AI endpoints or payments in CI. Get consent before recording live participants outside tests.
- Keep self-hosting independent from any future hosted service. Never silently route requests elsewhere. Treat all model output as untrusted text.
- Test multilingual changes with different scripts and at narrow screen widths. Retain keyboard navigation, accessible labels and explicit playback controls.
- Add a regression test with each fix. Update documentation when setup, consent or data flow changes. Avoid submitting copyrighted datasets or recordings.
