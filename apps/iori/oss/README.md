# iori

A personal knowledge management platform connected to the Fediverse, running on Cloudflare Workers.

The application lives in [`apps/iori`](apps/iori). Start with its README:

- [README (English)](apps/iori/README.md)
- [README (日本語)](apps/iori/README.ja.md)
- [Self-hosting and deployment](apps/iori/docs/operations/deploy.md)
- [Contributing](apps/iori/CONTRIBUTING.md)
- [Security policy](apps/iori/SECURITY.md)

## Repository Layout

| Path                       | Description                                          |
| -------------------------- | ---------------------------------------------------- |
| `apps/iori`                | The iori server and web client                       |
| `packages/result`          | The Result type and Railway Oriented Programming kit |
| `packages/iori-plugin-api` | The API that iori plugins are written against        |

Install the dependencies from the repository root with `pnpm install`, then follow the Setup section of the iori README.

## Where Development Happens

iori is developed in [`apps/iori` of iwasa-kosui/monorepo](https://github.com/iwasa-kosui/monorepo/tree/main/apps/iori), and this repository is updated from there automatically. Each sync replaces the files in this repository with the ones in the monorepo, and its commit message links to the monorepo commit it came from.

Issues and Pull Requests are welcome here. An accepted Pull Request is applied to the monorepo, and then comes back to this repository with the next sync.

## License

[MIT](LICENSE). See [THIRD_PARTY_NOTICES.md](apps/iori/THIRD_PARTY_NOTICES.md) for the bundled third-party assets.
