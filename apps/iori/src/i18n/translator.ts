import type { InstanceLocale } from '../domain/instanceSettings/instanceSettings.ts';
import { type MessageKey, messagesByLocale } from './messages.ts';

export type MessageParams = Readonly<Record<string, string | number>>;
export type Translator = (key: MessageKey, params?: MessageParams) => string;

const placeholder = /\{(\w+)\}/g;

export const createTranslator = (locale: InstanceLocale): Translator => {
  const messages = messagesByLocale[locale];
  return (key, params) =>
    params === undefined
      ? messages[key]
      : messages[key].replace(placeholder, (match, name: string) =>
        Object.hasOwn(params, name) ? String(params[name]) : match);
};
