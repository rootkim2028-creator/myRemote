// 한국곡과 미국곡 각 2~3천 곡, 유명 캐럴을 받아 supabase/data/catalog.json에 쌓는다.
// 실행: npm run catalog -- kr   (국내: 가수별 대표곡과 한국 인기차트, 약 15분)
//       npm run catalog -- us   (미국: 빌보드 Hot 100 기록에서 오래·높이 오른 곡, 약 40분)
//       npm run catalog -- title 벗   (곡명에 그 글자가 들어간 곡을 더 담을 때)
// 곡을 고르는 데만 빌보드 기록을 쓰고, 곡 정보·미리듣기·앨범 이미지는 Apple iTunes에서 받는다.
// 다시 돌리면 새 곡만 더해진다.
// DB에는 backend/upload_songs.py로 올린다. 미리듣기와 앨범 이미지가 실제로 열리는 곡만 담는다.
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PER_ARTIST = 25; // 국내 가수마다 검색 상위에서 담는 곡 수
const MAX_KOREA = 3000;
const US_TARGET = 2600; // 빌보드에서 담을 곡 수
const US_SINCE = '2015-01-01';
const US_POOL = 4000; // 이 기간의 상위 곡 중에서 찾는다
// 빌보드는 무료 공식 API가 없어, 공개된 Hot 100 주간 기록 자료를 쓴다
const BILLBOARD = 'https://raw.githubusercontent.com/mhollingshead/billboard-hot-100/main/all.json';
const MAX_CAROLS = 180;

// 가수 이름은 iTunes 미국 스토어의 표기
const KOREA = [
  'IU', 'BTS', 'BLACKPINK', 'NewJeans', 'aespa', 'IVE', 'LE SSERAFIM', 'SEVENTEEN', 'Stray Kids', 'TWICE', 'EXO', 'NCT DREAM', 'NCT 127', 'Red Velvet',
  'TOMORROW X TOGETHER', 'ENHYPEN', 'i-dle', 'ITZY', 'NMIXX', 'ILLIT', 'BABYMONSTER', 'RIIZE', 'ZEROBASEONE', 'BOYNEXTDOOR', 'TWS', 'PLAVE', 'KiiiKiii', 'Hearts2Hearts',
  'DAY6', 'QWER', 'N.Flying', 'THE BOYZ', 'MONSTA X', 'ATEEZ', 'TREASURE', 'MAMAMOO', "Girls' Generation", 'SHINee', 'SUPER JUNIOR', 'BIGBANG', '2NE1', 'KARA', 'Apink', 'GFRIEND', 'OH MY GIRL', 'STAYC', 'fromis_9', 'BTOB', 'Highlight', 'WINNER', 'iKON', 'GOT7', 'INFINITE',
  'JUNG KOOK', 'Jimin', 'V', 'Jin', 'j-hope', 'Agust D', 'RM', 'JENNIE', 'ROSÉ', 'LISA', 'JISOO', 'TAEYEON', 'BAEKHYUN', 'DOH KYUNG SOO', 'TAEMIN', 'SUNMI', 'CHUNG HA', 'HWASA', 'BIBI', 'Lee Young Ji', 'JEON SOMI',
  'ZICO', 'Jay Park', 'DEAN', 'Crush', 'Zion.T', 'Heize', 'Loco', 'pH-1', 'BIG Naughty', 'Epik High', 'Dynamic Duo', 'CHANGMO', 'BE\'O', 'Beenzino', 'GRAY', 'Paloalto', 'ASH ISLAND', 'LeeHi', 'Colde', 'offonoff',
  '10CM', 'AKMU', 'BOL4', 'Paul Kim', 'Sung Si Kyung', 'Park Hyo Shin', 'Lee Mujin', 'Lim Young Woong', 'Davichi', 'MeloMance', 'JANNABI', 'hyukoh', 'The Black Skirts', 'NELL', 'car, the garden', 'LUCY', 'Silica Gel', 'YOUNHA', 'Yerin Baek', 'SE SO NEON', 'wave to earth', 'HANRORO', 'Roy Kim', 'Jukjae', 'Choi Yu Ree', 'Kyoung Seo', 'Kwon Jin Ah', 'Sam Kim', 'Jung Seung Hwan', 'Park Won', 'Standing Egg', 'M.C the MAX', 'Buzz', 'YB', 'Lee Seung Chul', 'Lee Sun Hee', 'Kim Kwang Seok', 'Lee Moon Sae', 'Shin Seung Hun', 'BAEK A', 'Gummy', 'Ailee', 'K.Will', '2AM', 'Urban Zakapa', 'Busker Busker', 'Daybreak', 'ONEWE', 'Xdinary Heroes',
];
// 차트에 없을 수 있는 유명 캐럴: [검색어, 가수명에 포함될 글자]
const CAROLS = [
  ['EXO The First Snow', 'EXO'], ['EXO Miracles in December', 'EXO'], ['IU Merry Christmas in Advance', 'IU'], ['Sung Si Kyung Because Its Christmas', 'Sung'],
  ['TWICE Merry & Happy', 'TWICE'], ['BTS Christmas Love', 'Jimin'], ['SEVENTEEN Christmas', 'SEVENTEEN'], ['NCT DREAM Candy', 'NCT'], ['Red Velvet Wish Tree', 'Red Velvet'],
  ['TOMORROW X TOGETHER Christmas', 'TOMORROW'], ['Davichi Christmas', 'Davichi'], ['BTOB Winter', 'BTOB'], ['DAY6 Christmas', 'DAY6'], ['Lee Mujin snowing', 'Lee'],
  ['Zion.T Snow', 'Zion'], ['Wham Last Christmas', 'Wham'], ['Mariah Carey All I Want for Christmas Is You', 'Mariah'], ['Ariana Grande Santa Tell Me', 'Ariana'],
  ['Michael Buble Its Beginning to Look a Lot Like Christmas', 'Bubl'], ['Brenda Lee Rockin Around the Christmas Tree', 'Brenda'], ['Bobby Helms Jingle Bell Rock', 'Helms'],
  ['Kelly Clarkson Underneath the Tree', 'Clarkson'], ['Justin Bieber Mistletoe', 'Bieber'], ['Sia Snowman', 'Sia'], ['John Lennon Happy Xmas War Is Over', 'Lennon'],
  ['Nat King Cole The Christmas Song', 'Cole'], ['Frank Sinatra Have Yourself a Merry Little Christmas', 'Sinatra'], ['Bing Crosby White Christmas', 'Crosby'],
  ['Jose Feliciano Feliz Navidad', 'Feliciano'], ['Dean Martin Let It Snow', 'Martin'], ['Andy Williams Its the Most Wonderful Time of the Year', 'Williams'],
];

const CAROL_GENRE = /holiday|christmas|홀리데이|크리스마스/i;
const CAROL_TITLE = /christmas|x-?mas|santa|jingle|mistletoe|sleigh|rudolph|snowman|silent night|holy night|let it snow|winter wonderland|feliz navidad|크리스마스|캐럴|캐롤|산타/i;
// 반주, 속도 변경, 다른 언어판, 실황, 리믹스는 뺀다
const JUNK = /karaoke|backing track|made (famous|popular)|originally performed|tribute|ringtone|sped up|slowed|8d audio|remix|\binst(rumental)?\b|[([-]\s*live\b|(japanese|english|chinese) ver|a ?cappella|\(mr\)|melody mr|노래방|noraebang/i;

const FILE = new URL('../../supabase/data/catalog.json', import.meta.url);
const SONGS = new URL('../src/data/songs.json', import.meta.url);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const readList = async (file) => JSON.parse(await readFile(file, 'utf8').catch(() => '[]'));

async function json(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (res.ok) return JSON.parse(await res.text());
      console.log(`  HTTP ${res.status}, 잠시 대기`);
      await wait(res.status === 403 || res.status === 429 ? 60_000 : 6_000);
    } catch (error) {
      console.log(`  ${error.name}, 다시 시도`);
      await wait(6_000);
    }
  }
  return null;
}

const CACHE = path.join(tmpdir(), 'dropin-itunes-search');
async function search(term, limit) {
  const query = new URLSearchParams({ term, country: 'US', media: 'music', entity: 'song', limit: String(limit) });
  const file = path.join(CACHE, `${createHash('sha1').update(query.toString()).digest('hex')}.json`);
  const age = await stat(file).then((s) => Date.now() - s.mtimeMs, () => Infinity);
  if (age < 86_400_000) return JSON.parse(await readFile(file, 'utf8'));
  await wait(3_200);
  const results = (await json(`https://itunes.apple.com/search?${query}`))?.results;
  if (results) await writeFile(file, JSON.stringify(results));
  return results ?? [];
}

async function lookup(ids, country) {
  const found = new Map();
  for (let i = 0; i < ids.length; i += 150) {
    await wait(3_200);
    const data = await json(`https://itunes.apple.com/lookup?id=${ids.slice(i, i + 150).join(',')}&country=${country}`);
    if (!data) console.log(`  ${country} 조회 실패: ${i}번째 묶음`);
    for (const track of data?.results ?? []) found.set(track.trackId, track);
  }
  return found;
}

/** 파일이 실제로 열리는지 확인한다 (앞의 두 바이트만 받는다) */
async function opens(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { Range: 'bytes=0-1' }, signal: AbortSignal.timeout(20_000) });
      await res.body?.cancel();
      if (res.ok) return true;
      if (res.status === 404) return false;
    } catch {}
    await wait(2_000);
  }
  return false;
}

const usable = (t) => t && t.kind === 'song' && t.previewUrl && t.artworkUrl100 && !JUNK.test(`${t.trackName} ${t.artistName} ${t.collectionName}`);
const isCarol = (t) => CAROL_GENRE.test(t.primaryGenreName ?? '') || CAROL_TITLE.test(t.trackName ?? '');
const plain = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** 검색 결과가 그 가수의 곡인지 (함께 부른 곡 포함) */
const by = (track, name) => [track.artistName, ...track.artistName.split(/,|&| feat\.? | x /i)].some((part) => plain(part) === plain(name));
// 같은 곡이 여러 음반에 실려 있어, 괄호와 꼬리말을 뗀 곡명 + 첫 가수로 겹침을 판단한다
const sameKey = (title, artist) => `${plain(title.replace(/[([].*?[)\]]/g, '').replace(/\s-\s.*$/, ''))}|${plain(artist.split(/,|&| feat/i)[0])}`;

const [part, word] = process.argv.slice(2);
if (part !== 'kr' && part !== 'us' && !(part === 'title' && word)) throw new Error('kr, us, title 낱말 중 하나를 붙여 실행하세요: npm run catalog -- kr');
await mkdir(CACHE, { recursive: true });
const saved = await readList(FILE);
const known = [...(await readList(SONGS)), ...saved];
const ids = new Set(known.map((s) => s.id));
const keys = new Set(known.map((s) => sameKey(s.titleUs, s.artistUs)));
const fresh = [];
let carols = saved.filter((s) => s.carol).length;

/** 새 곡이면 담고 true. 캐럴은 정해진 수까지만 담는다 */
function take(track, region) {
  if (!usable(track)) return false;
  const carol = isCarol(track);
  const key = sameKey(track.trackName, track.artistName);
  if (ids.has(String(track.trackId)) || keys.has(key) || (carol && carols >= MAX_CAROLS)) return false;
  ids.add(String(track.trackId));
  keys.add(key);
  if (carol) carols++;
  fresh.push({ track, carol, region });
  return true;
}

const chart = async (path_) => [].concat((await json(`https://itunes.apple.com/${path_}/json`))?.feed?.entry ?? []).map((e) => Number(e.id.attributes['im:id']));

/** 곡 ID로 미국 스토어를 조회하고, 없으면 한국 스토어에서 가져온다 */
async function byIds(list) {
  const inUs = await lookup(list, 'US');
  const inKr = await lookup(list.filter((id) => !inUs.has(id)), 'KR');
  return list.map((id) => inUs.get(id) ?? inKr.get(id)).filter(Boolean);
}

async function korea() {
  // 유명 캐럴 먼저 (개수 제한에 밀리지 않게)
  for (const [term, artist] of CAROLS) {
    const pick = (await search(term, 10)).find((t) => usable(t) && isCarol(t) && t.artistName.toLowerCase().includes(artist.toLowerCase()));
    if (pick) take(pick, 'kr');
    else console.log(`  캐럴을 찾지 못함: ${term}`);
  }
  const data = await json('https://rss.marketingtools.apple.com/api/v2/kr/music/most-played/100/songs.json');
  const charted = await byIds((data?.feed?.results ?? []).map((r) => Number(r.id)));
  for (const track of charted) take(track, 'kr');
  console.log(`한국 인기차트 ${charted.length}곡 확인`);
  const lists = [];
  for (const [n, name] of KOREA.entries()) {
    const found = (await search(name, 200)).filter((t) => by(t, name) && usable(t) && !isCarol(t));
    lists.push(found);
    console.log(`[${n + 1}/${KOREA.length}] ${name}: ${found.length}곡`);
  }
  // 가수마다 첫 곡, 그다음 둘째 곡 순으로 담아 검색 순서가 한 가수에 몰리지 않게 한다
  const counts = new Array(lists.length).fill(0);
  for (let rank = 0; rank < 200; rank++) {
    lists.forEach((list, i) => {
      if (list[rank] && counts[i] < PER_ARTIST && fresh.length < MAX_KOREA && take(list[rank], 'kr')) counts[i]++;
    });
  }
}

async function us() {
  for (const track of await byIds(await chart('us/rss/topsongs/limit=100/genre=8'))) take(track, 'us');
  console.log(`홀리데이 차트에서 캐럴 ${fresh.length}곡`);
  const charts = await json(BILLBOARD);
  if (!charts) throw new Error('빌보드 기록을 받지 못함');
  // 점수: 매주 1위 100점 ~ 100위 1점을 더한다. 오래, 높이 오른 곡이 앞에 온다
  const score = new Map();
  for (const week of charts) {
    if (week.date < US_SINCE) continue;
    for (const entry of week.data) {
      const key = `${entry.song}\n${entry.artist}`;
      score.set(key, (score.get(key) ?? 0) + 101 - entry.this_week);
    }
  }
  const wanted = [...score].sort((a, b) => b[1] - a[1]).slice(0, US_POOL).map(([key, points], order) => {
    const [title, artist] = key.split('\n');
    const main = artist.startsWith('Tyler, The Creator') ? 'Tyler, The Creator'
      : artist.split(/ Featuring | Feat\.? | & |, | X | x | With | Duet | And | \+ |\/| \(/)[0];
    return { title, main, points, order };
  });
  console.log(`빌보드 ${US_SINCE.slice(0, 4)}년 이후 상위 ${wanted.length}곡에서 찾습니다 (최신 ${charts.at(-1).date})`);

  const match = (results, song) => results
    .filter((t) => usable(t) && plain(t.artistName).includes(plain(song.main)) && sameKey(t.trackName, '') === sameKey(song.title, ''))
    .sort((a, b) => (a.trackExplicitness === 'explicit') - (b.trackExplicitness === 'explicit') || a.trackName.length - b.trackName.length)[0];

  // 가수 한 명을 검색해 그 가수의 곡을 한꺼번에 찾는다. 점수 합이 큰 가수부터
  const groups = Map.groupBy(wanted, (song) => song.main);
  const order = [...groups].sort((a, b) => b[1].reduce((n, x) => n + x.points, 0) - a[1].reduce((n, x) => n + x.points, 0));
  const found = new Map(); // 빌보드 순서 → iTunes 곡
  const missed = [];
  let searched = 0;
  for (const [name, songs] of order) {
    if (found.size >= US_TARGET) break;
    const results = await search(name, 200);
    for (const song of songs) {
      const track = match(results, song);
      if (track) found.set(song.order, track);
      else missed.push(song);
    }
    if (++searched % 25 === 0) console.log(`가수 ${searched}명 검색, ${found.size}곡 찾음`);
  }
  // 순위가 높은데 가수 검색에서 못 찾은 곡은 곡명으로 한 번 더
  const retry = missed.filter((song) => song.order < 800).slice(0, 150);
  console.log(`상위곡 ${retry.length}곡을 곡명으로 다시 찾습니다`);
  for (const song of retry) {
    const track = match(await search(`${song.title} ${song.main}`, 15), song);
    if (track) found.set(song.order, track);
  }
  for (const [, track] of [...found].sort((a, b) => a[0] - b[0])) take(track, 'us');
}

/** 곡명(한국 또는 미국 스토어 표기)에 낱말이 들어간 곡을 담는다. 한국 스토어 검색은 결과가 없을 때가 많아 미국에서 찾는다 */
async function byTitle() {
  const found = await search(word, 200);
  const names = await lookup(found.map((t) => t.trackId), 'KR');
  const has = (t) => plain(t?.trackName ?? '').includes(plain(word));
  for (const track of found) if (has(track) || has(names.get(track.trackId))) take(track, 'kr');
}

await (part === 'kr' ? korea() : part === 'us' ? us() : byTitle());
console.log(`새 곡 ${fresh.length}곡 (캐럴 ${fresh.filter((f) => f.carol).length}). 한국어 표기를 조회합니다`);

// 한국 스토어의 표기 붙이기
const inKorea = await lookup(fresh.map((f) => f.track.trackId), 'KR');
const songs = fresh.map(({ track: us_, carol, region }) => {
  const kr = inKorea.get(us_.trackId);
  const best = kr?.previewUrl && kr.artworkUrl100 ? kr : us_;
  return {
    id: String(us_.trackId),
    title: best.trackName,
    artist: best.artistName,
    titleUs: us_.trackName,
    artistUs: us_.artistName,
    korean: best === kr,
    artwork: best.artworkUrl100.replace('100x100bb', '600x600bb'),
    preview: best.previewUrl,
    url: best.trackViewUrl,
    carol,
    region,
  };
});

// 미리듣기와 앨범 이미지가 실제로 열리는지 확인
console.log(`${songs.length}곡의 미리듣기와 앨범 이미지를 확인합니다`);
const passed = new Array(songs.length).fill(false);
let next = 0;
let done = 0;
await Promise.all(Array.from({ length: 20 }, async () => {
  while (next < songs.length) {
    const i = next++;
    passed[i] = (await opens(songs[i].artwork)) && (await opens(songs[i].preview));
    if (++done % 500 === 0) console.log(`  ${done}곡 확인`);
  }
}));
const added = songs.filter((_, i) => passed[i]);
const all = [...saved, ...added];
await mkdir(new URL('.', FILE), { recursive: true });
await writeFile(FILE, `[\n${all.map((s) => JSON.stringify(s)).join(',\n')}\n]\n`);
console.log(`열리지 않아 뺀 곡 ${songs.length - added.length}곡`);
console.log(`새로 담은 곡 ${added.length}곡 · 전체 ${all.length}곡 (국내 ${all.filter((s) => s.region === 'kr' && !s.carol).length}, 미국 ${all.filter((s) => s.region === 'us' && !s.carol).length}, 캐럴 ${all.filter((s) => s.carol).length})`);
