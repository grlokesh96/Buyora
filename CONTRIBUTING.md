# Contributing to Buyora

Thank you for helping improve Buyora. Contributions of bug fixes, documentation, tests, and new features are welcome.

## Before you start

- Check existing issues and pull requests to avoid duplicating work. For substantial changes, open an issue or discussion first to agree on the approach.
- Keep changes focused and explain the problem they solve.
- Never commit credentials, real customer data, or other secrets. Keep local settings in the ignored `.env` file; update `.env.example` only with safe placeholders when needed.

## Local setup

Follow the prerequisites and setup steps in the [README](README.md). The supported local integration environment is Docker Compose:

```sh
cp .env.example .env
# Review and set local values in .env
docker compose config --quiet
```

Build or run only the services relevant to your change when possible, for example:

```sh
docker compose build auth
docker compose up -d auth
```

See [`services/README.md`](services/README.md) for service-specific dependency and build-context guidance. Do not run `services/sql/test.sql` against data you want to keep; it contains destructive reset statements.

## Making a change

1. Create a topic branch from the current default branch.
2. Make the smallest coherent change and follow the conventions of the affected service.
3. Add or update tests and documentation where appropriate. Include configuration and dependency changes only when they are required.
4. Run relevant checks. At minimum, validate Compose changes with `docker compose config --quiet`; run the affected service's available tests, linting, or build checks. If a check cannot be run, note that in the pull request.
5. Review your diff for accidental generated files, secrets, unrelated edits, and destructive behavior.

## Pull requests

- Use a clear title describing the change and provide context, motivation, and any relevant issue links.
- Describe behavior changes, configuration or migration requirements, and how you tested the change. Include screenshots for user-facing visual changes when useful.
- Keep each pull request focused; split unrelated work into separate pull requests.
- Be responsive to review feedback and update the description when the scope changes.

By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Contributions are submitted under the repository's [MIT License](LICENSE).
