import z from 'zod/v4';

export type PluginSettingsJsonSchema = Readonly<Record<string, unknown>>;

export type PluginSettingsSchemaCheck =
  | Readonly<{ ok: true; jsonSchema: PluginSettingsJsonSchema }>
  | Readonly<{ ok: false; issues: readonly string[] }>;

type JsonObject = Readonly<Record<string, unknown>>;

const isJsonObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const commonKeys = ['type', 'title', 'description', 'default'];
const stringKeys = [...commonKeys, 'minLength', 'maxLength', 'format', 'pattern', 'enum'];
const numberKeys = [...commonKeys, 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum'];
const arrayKeys = [...commonKeys, 'items', 'minItems', 'maxItems'];
const rootKeys = ['$schema', 'type', 'title', 'description', 'properties', 'required', 'additionalProperties'];

const unsupportedKeys = (node: JsonObject, allowed: readonly string[]): readonly string[] =>
  Object.keys(node).filter((key) => !allowed.includes(key));

const itemsReasons = (name: string, items: unknown): readonly string[] => {
  if (!isJsonObject(items) || items.type !== 'string') return [`${name}: array items must be strings`];
  return unsupportedKeys(items, stringKeys).map((key) => `${name}: items "${key}" is not supported`);
};

const propertyReasons = (name: string, node: unknown): readonly string[] => {
  if (!isJsonObject(node)) return [`${name}: must be a JSON Schema object`];
  const { type } = node;
  const allowed = type === 'string'
    ? stringKeys
    : type === 'number' || type === 'integer'
    ? numberKeys
    : type === 'boolean'
    ? commonKeys
    : type === 'array'
    ? arrayKeys
    : undefined;
  if (allowed === undefined) {
    return [
      `${name}: must be a string, number, integer, boolean or an array of strings (found ${JSON.stringify(type)})`,
    ];
  }
  const reasons = unsupportedKeys(node, allowed).map((key) => `${name}: "${key}" is not supported`);
  return type === 'array' ? [...reasons, ...itemsReasons(name, node.items)] : reasons;
};

const rootReasons = (root: unknown): readonly string[] => {
  if (!isJsonObject(root) || root.type !== 'object' || !isJsonObject(root.properties)) {
    return ['settings schema must be an object with properties'];
  }
  const reasons: string[] = unsupportedKeys(root, rootKeys).map((key) => `"${key}" is not supported`);
  if (root.additionalProperties !== undefined && root.additionalProperties !== false) {
    reasons.push('additionalProperties must not be allowed');
  }
  for (const [name, node] of Object.entries(root.properties)) reasons.push(...propertyReasons(name, node));
  return reasons;
};

const zodDefTypeOf = (schema: unknown): unknown => {
  const internals = isJsonObject(schema) ? schema._zod : undefined;
  const def = isJsonObject(internals) ? internals.def : undefined;
  return isJsonObject(def) ? def.type : undefined;
};

const convert = (
  schema: z.ZodObject,
  io: 'input' | 'output',
): Readonly<{ ok: true; jsonSchema: unknown }> | Readonly<{ ok: false; message: string }> => {
  try {
    return { ok: true, jsonSchema: z.toJSONSchema(schema, { io }) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
};

export const checkPluginSettingsSchema = (schema: unknown): PluginSettingsSchemaCheck => {
  if (zodDefTypeOf(schema) !== 'object') return { ok: false, issues: ['settings schema must be a zod object schema'] };
  const zodObject = schema as z.ZodObject;
  const output = convert(zodObject, 'output');
  if (!output.ok) {
    return { ok: false, issues: [`settings schema cannot be converted to JSON Schema: ${output.message}`] };
  }
  const input = convert(zodObject, 'input');
  if (!input.ok) return { ok: false, issues: [`settings schema cannot be converted to JSON Schema: ${input.message}`] };
  const reasons = rootReasons(input.jsonSchema);
  if (reasons.length > 0) return { ok: false, issues: reasons };
  return { ok: true, jsonSchema: input.jsonSchema as PluginSettingsJsonSchema };
};
