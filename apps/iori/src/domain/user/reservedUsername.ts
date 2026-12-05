import { AiAgentBot } from '../aiAgentBot/aiAgentBot.ts';

const reserved: ReadonlySet<string> = new Set(
  [AiAgentBot.username, ...AiAgentBot.retiredUsernames].map((name) => name.toLowerCase()),
);

const isReserved = (username: string): boolean => reserved.has(username.toLowerCase());

export const ReservedUsername = {
  isReserved,
} as const;
