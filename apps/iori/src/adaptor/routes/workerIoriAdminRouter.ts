import type { RequestContext } from '@fedify/fedify';
import { type Context, Hono } from 'hono';
import z from 'zod/v4';

import type { BlockedInboxDomain } from '../../domain/blockedInboxDomain/blockedInboxDomain.ts';
import { BlockedInboxDomainName } from '../../domain/blockedInboxDomain/blockedInboxDomainName.ts';
import { Scope } from '../../domain/oauth/scope.ts';
import { Password } from '../../domain/password/password.ts';
import { InviteId } from '../../domain/registration/inviteId.ts';
import type { RegistrationInviteStatus } from '../../domain/registration/registrationInvite.ts';
import { RegistrationMode } from '../../domain/registration/registrationMode.ts';
import { Username } from '../../domain/user/username.ts';
import type { AddBlockedInboxDomainUseCase } from '../../useCase/addBlockedInboxDomain.ts';
import type { ChangeRegistrationModeUseCase } from '../../useCase/changeRegistrationMode.ts';
import type { CreateAccountByAdminUseCase } from '../../useCase/createAccountByAdmin.ts';
import type { GetRegistrationModeUseCase } from '../../useCase/getRegistrationMode.ts';
import type { IsInstanceAdmin } from '../../useCase/isInstanceAdmin.ts';
import type { IssueRegistrationInviteUseCase } from '../../useCase/issueRegistrationInvite.ts';
import type { ListBlockedInboxDomainsUseCase } from '../../useCase/listBlockedInboxDomains.ts';
import type { ListRegistrationInvitesUseCase } from '../../useCase/listRegistrationInvites.ts';
import type { RemoveBlockedInboxDomainUseCase } from '../../useCase/removeBlockedInboxDomain.ts';
import type { RevokeRegistrationInviteUseCase } from '../../useCase/revokeRegistrationInvite.ts';
import { handleInternalError } from './helper/mastodonErrors.ts';
import { readRequestBody } from './helper/requestBody.ts';
import { getMastodonPrincipal, type MastodonAuthEnv, type MastodonAuthn } from './mastodonAuthn.ts';

export type WorkerIoriAdminRouterDeps = Readonly<{
  authn: MastodonAuthn;
  isInstanceAdmin: IsInstanceAdmin;
  getRegistrationModeUseCase: GetRegistrationModeUseCase;
  changeRegistrationModeUseCase: ChangeRegistrationModeUseCase;
  createAccountByAdminUseCase: CreateAccountByAdminUseCase;
  issueRegistrationInviteUseCase: IssueRegistrationInviteUseCase;
  listRegistrationInvitesUseCase: ListRegistrationInvitesUseCase;
  revokeRegistrationInviteUseCase: RevokeRegistrationInviteUseCase;
  addBlockedInboxDomainUseCase: AddBlockedInboxDomainUseCase;
  removeBlockedInboxDomainUseCase: RemoveBlockedInboxDomainUseCase;
  listBlockedInboxDomainsUseCase: ListBlockedInboxDomainsUseCase;
  origin: string;
  createContext: (request: Request) => RequestContext<unknown>;
}>;

export type IoriAdminRegistrationResponse = Readonly<{ mode: RegistrationMode }>;
export type IoriAdminAccountResponse = Readonly<{ id: string; username: string }>;
export type IoriAdminInviteIssuedResponse = Readonly<{ id: string; url: string; expiresAt: string }>;
export type IoriAdminInviteResponse = Readonly<{
  id: string;
  createdAt: string;
  expiresAt: string;
  status: RegistrationInviteStatus;
  usedByUsername: string | null;
}>;
export type IoriAdminInvitesResponse = Readonly<{ invites: ReadonlyArray<IoriAdminInviteResponse> }>;
export type IoriAdminBlockedInboxDomainResponse = Readonly<{ domain: string; createdAt: string }>;
export type IoriAdminBlockedInboxDomainsResponse = Readonly<{
  domains: ReadonlyArray<IoriAdminBlockedInboxDomainResponse>;
}>;

const invalidToken = { error: 'The access token is invalid' } as const;
const forbidden = { error: 'Forbidden' } as const;
const read = Scope.orThrow('read');
const write = Scope.orThrow('write');

const registrationBodySchema = z.object({ mode: RegistrationMode.zodType });
const blockedInboxDomainBodySchema = z.object({ domain: BlockedInboxDomainName.zodType });
const accountBodySchema = z.object({ username: Username.zodType, password: Password.zodType });

const toBlockedInboxDomainResponse = (blocked: BlockedInboxDomain): IoriAdminBlockedInboxDomainResponse => ({
  domain: blocked.domain,
  createdAt: new Date(blocked.createdAt).toISOString(),
});

const validationFailed = (field: string) => ({ error: `Validation failed: ${field}` }) as const;

const failedField = (error: z.ZodError): string => String(error.issues[0]?.path[0] ?? 'body');

export const createWorkerIoriAdminRouter = ({
  authn,
  isInstanceAdmin,
  getRegistrationModeUseCase,
  changeRegistrationModeUseCase,
  createAccountByAdminUseCase,
  issueRegistrationInviteUseCase,
  listRegistrationInvitesUseCase,
  revokeRegistrationInviteUseCase,
  addBlockedInboxDomainUseCase,
  removeBlockedInboxDomainUseCase,
  listBlockedInboxDomainsUseCase,
  origin,
  createContext,
}: WorkerIoriAdminRouterDeps): Hono<MastodonAuthEnv> => {
  const isAdmin = (c: Context<MastodonAuthEnv>) => isInstanceAdmin(getMastodonPrincipal(c)?.userId ?? undefined);

  return new Hono<MastodonAuthEnv>()
    .onError(handleInternalError)
    .get('/iori/v1/admin/registration', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const resolved = await getRegistrationModeUseCase.run({ actorUserId });
      if (!resolved.ok) return c.json(forbidden, 403);
      return c.json({ mode: resolved.val } satisfies IoriAdminRegistrationResponse);
    })
    .put('/iori/v1/admin/registration', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const body = registrationBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json(validationFailed('mode'), 422);
      const changed = await changeRegistrationModeUseCase.run({ actorUserId, mode: body.data.mode });
      if (!changed.ok) return c.json(forbidden, 403);
      return c.json({ mode: changed.val } satisfies IoriAdminRegistrationResponse);
    })
    .post('/iori/v1/admin/accounts', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const body = accountBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json(validationFailed(failedField(body.error)), 422);
      const created = await createAccountByAdminUseCase.run({
        actorUserId,
        username: body.data.username,
        password: body.data.password,
        ctx: createContext(c.req.raw),
      });
      if (created.ok) {
        return c.json(
          { id: created.val.user.id, username: created.val.user.username } satisfies IoriAdminAccountResponse,
          201,
        );
      }
      switch (created.err.type) {
        case 'NotInstanceAdminError':
          return c.json(forbidden, 403);
        case 'UsernameAlreadyTakenError':
          return c.json({ error: 'username_taken' }, 409);
        case 'RegistrationClosedError':
          return c.json({ error: 'registration_closed' }, 409);
        default: {
          const unhandled: never = created.err;
          throw new Error(`The account creation failed: ${JSON.stringify(unhandled)}`);
        }
      }
    })
    .post('/iori/v1/admin/invites', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const issued = await issueRegistrationInviteUseCase.run({ actorUserId });
      if (!issued.ok) return c.json(forbidden, 403);
      return c.json(
        {
          id: issued.val.id,
          url: `${origin}/sign-up?invite=${issued.val.token}`,
          expiresAt: new Date(issued.val.expiresAt).toISOString(),
        } satisfies IoriAdminInviteIssuedResponse,
        201,
      );
    })
    .get('/iori/v1/admin/invites', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const listed = await listRegistrationInvitesUseCase.run({ actorUserId });
      if (!listed.ok) return c.json(forbidden, 403);
      return c.json(
        {
          invites: listed.val.map((invite) => ({
            id: invite.id,
            createdAt: new Date(invite.createdAt).toISOString(),
            expiresAt: new Date(invite.expiresAt).toISOString(),
            status: invite.status,
            usedByUsername: invite.usedByUsername,
          })),
        } satisfies IoriAdminInvitesResponse,
      );
    })
    .delete('/iori/v1/admin/invites/:id', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const inviteId = InviteId.parse(c.req.param('id'));
      if (!inviteId.ok) return c.json({ error: 'invite_not_found' }, 404);
      const revoked = await revokeRegistrationInviteUseCase.run({ actorUserId, inviteId: inviteId.val });
      if (revoked.ok) return c.body(null, 204);
      switch (revoked.err.type) {
        case 'NotInstanceAdminError':
          return c.json(forbidden, 403);
        case 'InviteNotFoundError':
          return c.json({ error: 'invite_not_found' }, 404);
        case 'InviteAlreadyUsedError':
          return c.json({ error: 'invite_used' }, 409);
        default: {
          const unhandled: never = revoked.err;
          throw new Error(`The invite revocation failed: ${JSON.stringify(unhandled)}`);
        }
      }
    })
    .get('/iori/v1/admin/blocked-inbox-domains', authn.requireUser(read), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      const listed = await listBlockedInboxDomainsUseCase.run({ actorUserId });
      if (!listed.ok) return c.json(forbidden, 403);
      return c.json(
        { domains: listed.val.map(toBlockedInboxDomainResponse) } satisfies IoriAdminBlockedInboxDomainsResponse,
      );
    })
    .post('/iori/v1/admin/blocked-inbox-domains', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const body = blockedInboxDomainBodySchema.safeParse(await readRequestBody(c));
      if (!body.success) return c.json(validationFailed('domain'), 422);
      const added = await addBlockedInboxDomainUseCase.run({ actorUserId, domain: body.data.domain });
      if (added.ok) {
        return c.json(toBlockedInboxDomainResponse(added.val) satisfies IoriAdminBlockedInboxDomainResponse, 201);
      }
      switch (added.err.type) {
        case 'NotInstanceAdminError':
          return c.json(forbidden, 403);
        case 'BlockedInboxDomainAlreadyAddedError':
          return c.json({ error: 'domain_already_blocked' }, 409);
        default: {
          const unhandled: never = added.err;
          throw new Error(`The blocked inbox domain addition failed: ${JSON.stringify(unhandled)}`);
        }
      }
    })
    .delete('/iori/v1/admin/blocked-inbox-domains/:domain', authn.requireUser(write), async (c) => {
      const actorUserId = getMastodonPrincipal(c)?.userId ?? undefined;
      if (actorUserId === undefined) return c.json(invalidToken, 401);
      if (!await isAdmin(c)) return c.json(forbidden, 403);
      const domain = BlockedInboxDomainName.parse(c.req.param('domain'));
      if (!domain.ok) return c.json({ error: 'domain_not_found' }, 404);
      const removed = await removeBlockedInboxDomainUseCase.run({ actorUserId, domain: domain.val });
      if (removed.ok) return c.body(null, 204);
      switch (removed.err.type) {
        case 'NotInstanceAdminError':
          return c.json(forbidden, 403);
        case 'BlockedInboxDomainNotFoundError':
          return c.json({ error: 'domain_not_found' }, 404);
        default: {
          const unhandled: never = removed.err;
          throw new Error(`The blocked inbox domain removal failed: ${JSON.stringify(unhandled)}`);
        }
      }
    });
};
