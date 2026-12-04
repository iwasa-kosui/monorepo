export const PLUGIN_API_VERSION = '0.1.17';

export const API_VERSION_RANGE_PATTERN = /^\^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

type Version = readonly [major: number, minor: number, patch: number];

const versionOf = (match: RegExpExecArray, offset: number): Version => [
  Number(match[offset]),
  Number(match[offset + 1]),
  Number(match[offset + 2]),
];

const parseVersion = (version: string): Version | undefined => {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  return match === null ? undefined : versionOf(match, 1);
};

const isAtLeast = (version: Version, floor: Version): boolean => {
  for (const index of [0, 1, 2] as const) {
    if (version[index] !== floor[index]) return version[index] > floor[index];
  }
  return true;
};

const sameLeadingParts = (version: Version, floor: Version, count: 1 | 2 | 3): boolean =>
  version.slice(0, count).every((part, index) => part === floor[index]);

export const satisfiesApiVersion = (range: string, version: string = PLUGIN_API_VERSION): boolean => {
  const rangeMatch = API_VERSION_RANGE_PATTERN.exec(range);
  const actual = parseVersion(version);
  if (rangeMatch === null || actual === undefined) return false;
  const floor = versionOf(rangeMatch, 1);
  const [major, minor] = floor;
  const leadingParts = major > 0 ? 1 : minor > 0 ? 2 : 3;
  return sameLeadingParts(actual, floor, leadingParts) && isAtLeast(actual, floor);
};
