# iori

A personal knowledge management platform connected to the Fediverse

> **Iori (庵)** — A small hermitage for quiet contemplation, weaving knowledge, and connecting with the world

[日本語版 README](README.ja.md)

## Concept

iori provides a "**second brain connected to collective intelligence**" — not just recording and organizing your daily thoughts, but also **collecting knowledge from others** through the Fediverse and **sharing your own knowledge**.

### Why Build This?

- Own your **personal knowledge base** without depending on large platforms
- **Accumulate, organize, and systematize** thoughts instead of letting them slip away
- **Collect knowledge from others** via the Fediverse and merge it with your own
- **Share and publish** accumulated knowledge when needed

## Key Features

### Knowledge Collection

| Feature          | Description                                                         | Status      |
| ---------------- | ------------------------------------------------------------------- | ----------- |
| Follow           | Subscribe to interesting users and receive their notes continuously | Implemented |
| Bookmark         | Save useful notes for later reference and organization              | Implemented |
| Quote            | Incorporate others' notes with your own thoughts added              | Implemented |
| Bluesky Timeline | Import the Bluesky timeline                                         | Implemented |
| Timeline Summary | Summarize the timeline with AI                                      | Implemented |
| Translation      | Translate notes with AI                                             | Implemented |
| Daily Digest     | Generate a daily digest with AI                                     | Implemented |

### Knowledge Accumulation & Organization

| Feature  | Description                                     | Status      |
| -------- | ----------------------------------------------- | ----------- |
| Notes    | Record fleeting thoughts and memos (short-form) | Implemented |
| Threads  | Develop thinking through replies to notes       | Implemented |
| Articles | Long-form content that compiles threads         | Implemented |
| Search   | Search post text by partial match               | Implemented |
| Tags     | Categorize notes and articles with tags         | Not yet     |

### Knowledge Sharing

| Feature            | Description                                                 | Status      |
| ------------------ | ----------------------------------------------------------- | ----------- |
| ActivityPub        | Interoperate with Mastodon, Misskey, and others             | Implemented |
| Like & Repost      | React to others' notes                                      | Implemented |
| Emoji Reactions    | React with custom emojis                                    | Implemented |
| Notifications      | Follow, like, and reply notifications with Web Push support | Implemented |
| Bluesky Cross-post | Post notes to Bluesky at the same time                      | Implemented |
| Mastodon API       | Mastodon-compatible API for Mastodon client apps            | Implemented |
| AI Bot             | Answer mentions with an AI bot                              | Implemented |

### Account & Safety

| Feature      | Description                            | Status      |
| ------------ | -------------------------------------- | ----------- |
| Passkey Auth | Sign in with passkeys                  | Implemented |
| Mute         | Hide a user's notes                    | Implemented |
| Block        | Block a user from interacting with you | Implemented |

## Tech Stack

| Category        | Technology                                               |
| --------------- | -------------------------------------------------------- |
| Runtime         | Cloudflare Workers                                       |
| Framework       | [Hono](https://hono.dev/)                                |
| Federation      | [Fedify](https://fedify.dev/)                            |
| Database        | Cloudflare D1 + [Drizzle ORM](https://orm.drizzle.team/) |
| Storage / Queue | Cloudflare R2, KV, Queues                                |
| AI              | Workers AI                                               |
| Validation      | [Zod](https://zod.dev/)                                  |
| Build           | [Vite](https://vite.dev/)                                |

## Setup

### Requirements

- Node.js 24.x
- pnpm

The local Worker runs on the local D1, R2, KV, and Queues emulation of `wrangler dev`. It needs no Cloudflare account and no external database.

### Installation

Run the following commands in the `apps/iori` directory.

1. Install the dependencies

```bash
pnpm install
```

2. Build the workspace package `result`

```bash
pnpm --filter result run build
```

3. Apply the D1 migrations to the local database

```bash
pnpm d1:migrate:local
```

This command applies the migrations in `drizzle-d1/` to the local D1 database `iori-local`.

4. Start the local Worker

```bash
pnpm dev:worker
```

This command builds the client assets and then starts `wrangler dev` with `workers/iori/wrangler.local.jsonc`. The local configuration sets `ORIGIN` to `http://localhost:8787`.

5. Register the first account

Open `http://localhost:8787/sign-up?invite=local-dev-owner-invite-code` in a browser, then enter a username and a password. The code `local-dev-owner-invite-code` is the value of `IORI_OWNER_INVITE_CODE` in `workers/iori/wrangler.local.jsonc`. The first account becomes the admin. Use this code only for local development.

## Development

```bash
# Start the local Worker
pnpm dev:worker

# Apply D1 migrations to the local database
pnpm d1:migrate:local

# Build the result workspace package
pnpm --filter result run build

# Checks to run before opening a Pull Request
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test:ci
pnpm test:workerd
pnpm build
```

To fix lint and formatting errors, run `pnpm lint:fix` and `pnpm format`.

To deploy iori to your own Cloudflare account, see [Deploying iori](docs/operations/deploy.md).

## Architecture

```
src/
├── adaptor/       # Infrastructure layer (routing, DB, federation)
├── domain/        # Domain models, business logic
├── useCase/       # Application use cases
├── ui/            # UI components, pages
├── federation.ts  # ActivityPub configuration
└── worker.ts      # Worker entry point
```

## Documentation

See the `docs/` directory for detailed documentation.

### RDRA (Requirements Definition)

| Document                                              | Contents                             |
| ----------------------------------------------------- | ------------------------------------ |
| [System Value](docs/rdra/system-value.md)             | Product vision, actors, requirements |
| [System Environment](docs/rdra/system-environment.md) | Usage scenarios, business use cases  |
| [Information Model](docs/rdra/information-model.md)   | Domain model, aggregates, events     |
| [State Model](docs/rdra/state-model.md)               | State transitions, business rules    |

### For Developers

| Document         | Contents                      |
| ---------------- | ----------------------------- |
| [ADR](docs/adr/) | Architecture Decision Records |

## Glossary

| Term        | Definition                                           |
| ----------- | ---------------------------------------------------- |
| **Note**    | Short text for recording daily thoughts              |
| **Thread**  | A chain of replies to notes; developing thoughts     |
| **Article** | A compilation of threads; the trajectory of thinking |

## License

iori is released under the [MIT License](LICENSE). For third-party works bundled in this repository, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

To report a security issue, see [SECURITY.md](SECURITY.md). To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).
