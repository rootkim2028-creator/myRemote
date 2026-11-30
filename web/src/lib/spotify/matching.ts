export interface ExportSong {
  title: string;
  artist: string;
  /** Alternate catalog spellings, such as iTunes' English title and artist. */
  titleUs?: string;
  artistUs?: string;
  isrc?: string;
  durationMs?: number;
}

export interface SpotifyTrack {
  uri: string;
  name: string;
  artists: { name: string }[];
  duration_ms: number;
  external_ids?: { isrc?: string };
}

const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function similarity(a: string, b: string) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const left = [...a];
  const right = [...b];
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    for (let j = 1; j <= right.length; j++) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return 1 - previous[right.length] / Math.max(left.length, right.length);
}

export function matchTrack(song: ExportSong, candidates: SpotifyTrack[]) {
  const wantedTitles = [...new Set([song.title, song.titleUs].filter((value): value is string => Boolean(value?.trim())).map(normalize))];
  const wantedArtists = [...new Set([song.artist, song.artistUs].filter((value): value is string => Boolean(value?.trim())).map(normalize))];
  let best: { track: SpotifyTrack; score: number; titleScore: number; artistScore: number } | null = null;

  for (const track of candidates) {
    if (song.isrc && track.external_ids?.isrc?.toUpperCase() === song.isrc.toUpperCase()) return track;
    const titleScore = Math.max(...wantedTitles.map((title) => similarity(title, normalize(track.name))), 0);
    const artistScore = Math.max(...wantedArtists.flatMap((artist) => track.artists.map(({ name }) => similarity(artist, normalize(name)))), 0);
    const durationPenalty = song.durationMs
      ? Math.min(Math.abs(song.durationMs - track.duration_ms) / 60_000, 0.2)
      : 0;
    const score = titleScore * 0.68 + artistScore * 0.32 - durationPenalty;
    if (!best || score > best.score) best = { track, score, titleScore, artistScore };
  }

  return best && best.titleScore >= 0.72 && best.artistScore >= 0.45 && best.score >= 0.65 ? best.track : null;
}
