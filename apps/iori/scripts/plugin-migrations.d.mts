export const PLUGIN_MIGRATIONS_DIRECTORY: string;
export const PLUGIN_MIGRATIONS_TABLE: string;

export type PluginMigration = { pluginId: string; name: string; sql: string };

export type PluginMigrationsPlugin = { readonly id: string; readonly migrations?: string };

export const collectPluginMigrations: (input: {
  plugins: readonly PluginMigrationsPlugin[];
  baseDir: string;
}) => { ok: true; migrations: PluginMigration[] } | { ok: false; errors: string[] };

export const writePluginMigrations: (outDir: string, migrations: readonly PluginMigration[]) => void;

export const splitPluginMigrationStatements: (sql: string) => string[];

export const loadIoriPlugins: () => Promise<readonly PluginMigrationsPlugin[]>;

export const preparePluginMigrations: (input: {
  plugins: readonly PluginMigrationsPlugin[];
  baseDir?: string;
  outDir?: string;
}) => { ok: true; count: number; directory: string } | { ok: false; errors: string[] };
