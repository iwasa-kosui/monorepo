import type { InstanceLocale } from '../domain/instanceSettings/instanceSettings.ts';
import type { jaMessages } from './messages.ja.ts';
import { type MessageKey, messagesByLocale } from './messages.ts';

type PlaceholderNames<Message extends string> = Message extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PlaceholderNames<Rest>
  : never;

export type MessagePlaceholders<Key extends MessageKey> = PlaceholderNames<(typeof jaMessages)[Key]>;
export type MessageParams<Key extends MessageKey> = Readonly<Record<MessagePlaceholders<Key>, string | number>>;

export type PlainMessageKey = {
  [Key in MessageKey]: [MessagePlaceholders<Key>] extends [never] ? Key : never;
}[MessageKey];

export type Translator = <Key extends MessageKey>(
  key: Key,
  ...args: [MessagePlaceholders<Key>] extends [never] ? [] : [params: MessageParams<Key>]
) => string;

const placeholder = /\{(\w+)\}/g;

export const createTranslator = (locale: InstanceLocale): Translator => {
  const messages = messagesByLocale[locale];
  return (key, ...args) => {
    const params: Readonly<Record<string, string | number>> | undefined = args[0];
    return params === undefined
      ? messages[key]
      : messages[key].replace(
        placeholder,
        (match, name: string) => Object.hasOwn(params, name) ? String(params[name]) : match,
      );
  };
};
