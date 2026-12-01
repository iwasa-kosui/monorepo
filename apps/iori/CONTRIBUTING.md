# Contributing

Issues and Pull Requests are welcome. For a large change, please open an Issue first to discuss it.

To report a vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening an Issue.

## Development Setup

Follow the Setup section of [README.md](README.md) to install the dependencies and start the local Worker.

## Before Opening a Pull Request

Run these commands, as listed in the Development section of the README, and fix any failures:

```bash
pnpm exec tsc --noEmit
pnpm lint:fix
pnpm format
pnpm test
pnpm build
```

## Commit Messages

Write commit messages in the Conventional Commits format:

```
<type>(<scope>): <description>
```

## Mentions on GitHub

A bare `@name` in a commit message, Issue, or Pull Request notifies the GitHub account with that name, which may be an unrelated person. Wrap every word that starts with `@` in backticks. This includes npm scopes and Fediverse handles, for example `@scope/package` and `@user@example.com`.

## Design Documents

The Documentation section of [README.md](README.md) links to the requirements documents and the Architecture Decision Records under `docs/`.

## License

By contributing, you agree that your contribution is provided under the MIT License in the [LICENSE](LICENSE) file.
