import { definePlugin } from '@iwasa-kosui/iori-plugin-api';
import z from 'zod/v4';

import { PluginRegistry } from '../../../../plugin/pluginRegistry.ts';

export const actorScopedPlugin = definePlugin({
  id: 'sample-actor',
  apiVersion: '^0.1.0',
  scope: 'actor',
  extensions: {
    routes: [
      {
        method: 'GET',
        path: '/public',
        auth: 'public',
        handle: (_request, ctx) => Response.json({ plugin: ctx.plugin.id, actor: ctx.actor ?? null }),
      },
      {
        method: 'POST',
        path: '/echo',
        auth: 'actor',
        handle: async (request, ctx) => Response.json({ actor: ctx.actor, body: await request.text() }),
      },
      {
        method: 'GET',
        path: '/admin',
        auth: 'admin',
        handle: (_request, ctx) => Response.json({ actor: ctx.actor ?? null }),
      },
      {
        method: 'GET',
        path: '/boom',
        auth: 'public',
        handle: () => {
          throw new Error('boom');
        },
      },
      {
        method: 'GET',
        path: '/boom-async',
        auth: 'public',
        handle: async () => {
          throw new Error('boom async');
        },
      },
    ],
  },
});

export const instanceScopedPlugin = definePlugin({
  id: 'sample-instance',
  apiVersion: '^0.1.0',
  scope: 'instance',
  extensions: {
    routes: [
      { method: 'GET', path: '/info', auth: 'public', handle: () => Response.json({ info: true }) },
      { method: 'GET', path: '/admin', auth: 'admin', handle: () => Response.json({ admin: true }) },
    ],
  },
});

const settingsRoutes = [
  {
    method: 'GET',
    path: '/show',
    auth: 'public',
    handle: (_request: Request, ctx: { settings: unknown }) => Response.json(ctx.settings),
  },
  {
    method: 'GET',
    path: '/mine',
    auth: 'actor',
    handle: (_request: Request, ctx: { settings: unknown }) => Response.json(ctx.settings),
  },
  {
    method: 'GET',
    path: '/admin-show',
    auth: 'admin',
    handle: (_request: Request, ctx: { settings: unknown }) => Response.json(ctx.settings),
  },
] as const;

export const settingsPlugin = definePlugin({
  id: 'sample-settings',
  apiVersion: '^0.1.0',
  scope: 'actor',
  settings: {
    instance: z.object({
      greeting: z.string().min(1).max(20).default('hello'),
      limit: z.number().int().min(1).max(10).default(3),
    }),
    actor: z.object({
      nickname: z.string().max(10).default('friend'),
      notify: z.boolean().default(false),
    }),
  },
  extensions: { routes: settingsRoutes },
});

export const requiredSettingsPlugin = definePlugin({
  id: 'sample-required',
  apiVersion: '^0.1.0',
  scope: 'actor',
  settings: {
    instance: z.object({ region: z.enum(['jp', 'us']) }),
    actor: z.object({ handle: z.string().min(1) }),
  },
  extensions: { routes: settingsRoutes },
});

const readsAllSecrets = async (
  _request: Request,
  ctx: { secrets: { get: (name: never) => Promise<string | undefined> } },
) => {
  const get = ctx.secrets.get as (name: string) => Promise<string | undefined>;
  return Response.json({
    instance: (await get('API_KEY')) ?? null,
    unsetInstance: (await get('SPARE_KEY')) ?? null,
    actor: (await get('USER_TOKEN')) ?? null,
    undeclared: (await get('NOT_DECLARED')) ?? null,
  });
};

export const secretsPlugin = definePlugin({
  id: 'sample-secrets',
  apiVersion: '^0.1.0',
  scope: 'actor',
  secrets: { instance: ['API_KEY', 'SPARE_KEY'], actor: ['USER_TOKEN', 'SECOND_TOKEN'] },
  extensions: {
    routes: [
      { method: 'GET', path: '/read', auth: 'public', handle: readsAllSecrets },
      { method: 'GET', path: '/mine', auth: 'actor', handle: readsAllSecrets },
      { method: 'GET', path: '/admin-read', auth: 'admin', handle: readsAllSecrets },
    ],
  },
});

export const instanceSecretsPlugin = definePlugin({
  id: 'sample-instance-secrets',
  apiVersion: '^0.1.0',
  scope: 'instance',
  secrets: { instance: ['ONLY_KEY'] },
  extensions: { routes: [] },
});

export const samplePluginRegistry = (): PluginRegistry => {
  const registry = PluginRegistry.build([actorScopedPlugin, instanceScopedPlugin]);
  if (registry.rejections.length > 0) throw new Error(JSON.stringify(registry.rejections));
  return registry;
};

export const eventHandlersPlugin = definePlugin({
  id: 'sample-events',
  apiVersion: '^0.1.0',
  scope: 'instance',
  extensions: {
    events: [
      { name: 'on-post', events: ['post.created', 'post.updated'], handle: () => {} },
      { name: 'on-like', events: ['like.localLikeCreated'], handle: () => {} },
    ],
  },
});
