const LYRICS_SPECIAL_CHARS = /[\\[\]{}#]/g;
const TAG_VALUE_SPECIAL_CHARS = /[\\}]/g;

function escape(string: string, specialChars: RegExp): string {
  return string.replace(specialChars, (char) => `\\${char}`);
}

export function escapeLyrics(lyrics: string): string {
  return escape(lyrics, LYRICS_SPECIAL_CHARS);
}

export function escapeTagValue(value: string): string {
  return escape(value, TAG_VALUE_SPECIAL_CHARS);
}
