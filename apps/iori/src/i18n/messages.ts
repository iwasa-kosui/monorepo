import type { InstanceLocale } from '../domain/instanceSettings/instanceSettings.ts';
import { jaMessages } from './messages.ja.ts';

export type MessageKey = keyof typeof jaMessages;
export type Messages = Readonly<Record<MessageKey, string>>;

export const messagesByLocale: Readonly<Record<InstanceLocale, Messages>> = {
  ja: jaMessages,
};
