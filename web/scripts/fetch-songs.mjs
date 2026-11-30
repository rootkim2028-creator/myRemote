// 데모에 쓸 곡을 iTunes에서 받아 src/data/songs.json에 더한다.
// 실행: npm run songs   (분당 호출 한도 때문에 몇 분 걸림. 이미 받은 곡은 건너뛰므로 다시 돌려도 된다)
import { readFile, writeFile } from 'node:fs/promises';

// [키, 검색어, 가수명에 포함될 글자, 곡명에 포함될 글자(|로 여러 개)]
const SEARCH = [
  // ── 국내
  ['palette', 'IU Palette', 'IU', 'palette|팔레트'],
  ['blueming', 'IU Blueming', 'IU', 'blueming|블루밍'],
  ['rain-and', 'Heize You Clouds Rain', 'Heize', 'clouds|비도 오고'],
  ['eat', 'Zion.T Eat', 'Zion.T', 'eat|꺼내'],
  ['instagram', 'DEAN instagram', 'DEAN', 'instagram'],
  ['horizon', 'YOUNHA Event Horizon', 'YOUNHA', 'horizon|사건의'],
  ['tomboy-hyukoh', 'hyukoh TOMBOY', 'hyukoh', 'tomboy'],
  ['wiing', 'hyukoh Comes And Goes', 'hyukoh', 'comes and goes|와리가리'],
  ['wonder', 'ADOY Wonder', 'ADOY', 'wonder'],
  ['antifreeze', 'The Black Skirts Antifreeze', 'Black Skirts', 'antifreeze'],
  ['she', 'JANNABI she', 'JANNABI', 'she'],
  ['supernova', 'aespa Supernova', 'aespa', 'supernova'],
  ['lovedive', 'IVE LOVE DIVE', 'IVE', 'love dive'],
  ['super', 'SEVENTEEN Super', 'SEVENTEEN', 'super|손오공'],
  ['dynamite', 'BTS Dynamite', 'BTS', 'dynamite'],
  ['hylt', 'BLACKPINK How You Like That', 'BLACKPINK', 'how you like that'],
  ['antifragile', 'LE SSERAFIM ANTIFRAGILE', 'LE SSERAFIM', 'antifragile'],
  ['dinosaur', 'AKMU DINOSAUR', 'AKMU', 'dinosaur'],
  ['galaxy', 'BOL4 Galaxy', 'BOL4', 'galaxy|우주를'],
  ['supershy', 'NewJeans Super Shy', 'NewJeans', 'super shy'],
  ['welcome', 'DAY6 Welcome to the Show', 'DAY6', 'welcome to the show'],
  ['tbh', 'QWER T.B.H', 'QWER', 't.b.h|고민중독'],
  ['stars', 'Jukjae Wanna go stargazing', 'Jukjae', 'star|별 보러'],
  ['twopeople', 'Sung Si Kyung Two People', 'Sung', 'two people|두 사람'],
  ['breakup', 'Park Jae Jung Lets Say Goodbye', 'Park Jae', 'goodbye|헤어지자'],
  ['worry', 'Lee Juck Dont Worry', 'Lee Juck', 'worry|걱정말아'],
  ['goodjob', 'Okdal Youve Worked Hard Today', 'OKDAL', 'worked hard|수고|today'],
  ['kissrain', 'Yiruma Kiss The Rain', 'Yiruma', 'kiss the rain'],
  // ── 해외
  ['blinding', 'The Weeknd Blinding Lights', 'Weeknd', 'blinding lights'],
  ['levitating', 'Dua Lipa Levitating', 'Dua Lipa', 'levitating'],
  ['uptown', 'Mark Ronson Uptown Funk Bruno Mars', 'Mark Ronson', 'uptown funk'],
  ['dontstop', 'Queen Dont Stop Me Now', 'Queen', "don't stop me now"],
  ['believer', 'Imagine Dragons Believer', 'Imagine Dragons', 'believer'],
  ['hottogo', 'Chappell Roan HOT TO GO', 'Chappell Roan', 'hot to go'],
  ['cruelsummer', 'Taylor Swift Cruel Summer', 'Taylor Swift', 'cruel summer'],
  ['espresso', 'Sabrina Carpenter Espresso', 'Sabrina Carpenter', 'espresso'],
  ['apt', 'ROSÉ Bruno Mars APT', 'ROS', 'apt'],
  ['dwas', 'Lady Gaga Bruno Mars Die With A Smile', 'Lady Gaga', 'die with a smile'],
  ['beautiful', 'Benson Boone Beautiful Things', 'Benson Boone', 'beautiful things'],
  ['asitwas', 'Harry Styles As It Was', 'Harry Styles', 'as it was'],
  ['heatwaves', 'Glass Animals Heat Waves', 'Glass Animals', 'heat waves'],
  ['lessiknow', 'Tame Impala The Less I Know The Better', 'Tame Impala', 'the less i know'],
  ['apocalypse', 'Cigarettes After Sex Apocalypse', 'Cigarettes', 'apocalypse'],
  ['spacesong', 'Beach House Space Song', 'Beach House', 'space song'],
  ['electricfeel', 'MGMT Electric Feel', 'MGMT', 'electric feel'],
  ['showme', 'Men I Trust Show Me How', 'Men I Trust', 'show me how'],
  ['bestpart', 'Daniel Caesar Best Part', 'Daniel Caesar', 'best part'],
  ['snooze', 'SZA Snooze', 'SZA', 'snooze'],
  ['sweater', 'The Neighbourhood Sweater Weather', 'Neighbourhood', 'sweater weather'],
  ['glimpse', 'Joji Glimpse of Us', 'Joji', 'glimpse of us'],
  ['paris', 'Lauv Paris in the Rain', 'Lauv', 'paris in the rain'],
  ['pinkwhite', 'Frank Ocean Pink White', 'Frank Ocean', 'pink'],
  ['dontknowwhy', 'Norah Jones Dont Know Why', 'Norah Jones', "don't know why"],
  ['bettertogether', 'Jack Johnson Better Together', 'Jack Johnson', 'better together'],
  ['photograph', 'Ed Sheeran Photograph', 'Ed Sheeran', 'photograph'],
  ['fromthestart', 'Laufey From The Start', 'Laufey', 'from the start'],
  ['gravity', 'John Mayer Gravity', 'John Mayer', 'gravity'],
  ['someonelikeyou', 'Adele Someone Like You', 'Adele', 'someone like you'],
  ['drivers', 'Olivia Rodrigo drivers license', 'Olivia Rodrigo', 'drivers license'],
  ['partysover', 'Billie Eilish when the partys over', 'Billie Eilish', "party's over"],
  ['loved', 'Lewis Capaldi Someone You Loved', 'Lewis Capaldi', 'someone you loved'],
  ['slowdancing', 'Joji Slow Dancing in the Dark', 'Joji', 'slow dancing'],
  ['fixyou', 'Coldplay Fix You', 'Coldplay', 'fix you'],
  ['herecomes', 'The Beatles Here Comes The Sun', 'Beatles', 'here comes the sun'],
  ['leanonme', 'Bill Withers Lean On Me', 'Bill Withers', 'lean on me'],
  ['countonme', 'Bruno Mars Count On Me', 'Bruno Mars', 'count on me'],
  ['experience', 'Ludovico Einaudi Experience', 'Einaudi', 'experience'],
  ['feather', 'Nujabes Feather', 'Nujabes', 'feather'],
  ['summer', 'Joe Hisaishi Summer', 'Hisaishi', 'summer'],
  ['timeinception', 'Hans Zimmer Time Inception', 'Zimmer', 'time'],
  ['awake', 'Tycho Awake', 'Tycho', 'awake'],
  ['veridis', 'Daft Punk Veridis Quo', 'Daft Punk', 'veridis'],
  ['maria', 'Khruangbin Maria Tambien', 'Khruangbin', 'maria'],
];

// 인기차트에서 고른 곡. ID로 한 번에 조회한다.
const CHART = {
  'xmas-mariah': 585972803, // All I Want for Christmas Is You
  'last-christmas': 202117984,
  'underneath': 720861445, // Underneath the Tree
  'santatellme': 1444319982,
  'choosintexas': 1844932150,
  'firstsnow': 854908536, // EXO 첫 눈
  'magnetic': 1734500896,
  'howsweet': 1744448416,
  'onthestreet': 1543850904, // 성시경 거리에서
  'willlove': 1703196825, // 한로로 사랑하게 될 거야
  'oneoh5': 1242155573, // 검정치마 한시 오분
  'snowing': 1598537212, // 이무진 눈이 오잖아
  'loveattack': 1764485170,
  'newera404': 1868617347,
};

const FILE = new URL('../src/data/songs.json', import.meta.url);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function results(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (res.ok) return (await res.json()).results;
      console.log(`  HTTP ${res.status}, 잠시 대기`);
      await wait(res.status === 403 || res.status === 429 ? 60_000 : 5_000);
    } catch (error) {
      console.log(`  ${error.name}, 다시 시도`);
      await wait(5_000);
    }
  }
  throw new Error('iTunes 응답 없음');
}

const lookup = async (ids, country) =>
  new Map((await results(`https://itunes.apple.com/lookup?id=${ids.join(',')}&country=${country}`)).map((r) => [r.trackId, r]));

function toSong(key, us, kr) {
  const main = us ?? kr;
  const best = kr ?? us;
  return {
    key,
    id: String(main.trackId),
    title: best.trackName,
    artist: best.artistName,
    titleUs: main.trackName,
    artistUs: main.artistName,
    korean: Boolean(kr),
    artwork: (best.artworkUrl100 ?? '').replace('100x100bb', '600x600bb'),
    preview: best.previewUrl ?? main.previewUrl ?? null,
    url: best.trackViewUrl,
  };
}

const songs = JSON.parse(await readFile(FILE, 'utf8'));
const have = new Set(songs.map((s) => s.key));
const save = () => writeFile(FILE, JSON.stringify(songs, null, 2) + '\n');
const add = (song) => {
  if (!song.preview || songs.some((s) => s.id === song.id)) return;
  songs.push(song);
  have.add(song.key);
};

// 1) 차트 곡: 미국·한국 조회 한 번씩
const chart = Object.entries(CHART).filter(([key]) => !have.has(key));
if (chart.length) {
  const ids = chart.map(([, id]) => id);
  const us = await lookup(ids, 'US');
  await wait(3_500);
  const kr = await lookup(ids, 'KR');
  for (const [key, id] of chart) {
    if (us.get(id) || kr.get(id)) add(toSong(key, us.get(id), kr.get(id)));
    else console.log('찾지 못함:', key);
  }
  await save();
  console.log(`차트 곡 반영, 현재 ${songs.length}곡`);
}

// 2) 검색: 미국 스토어에서 찾고 마지막에 한국 정보를 한꺼번에 붙인다
const found = [];
const missing = [];
for (const [key, term, artist, titles] of SEARCH) {
  if (have.has(key)) continue;
  await wait(3_300);
  const query = new URLSearchParams({ term, country: 'US', media: 'music', entity: 'song', limit: '15' });
  const list = await results(`https://itunes.apple.com/search?${query}`);
  const matches = list.filter((r) =>
    r.previewUrl &&
    r.artistName.toLowerCase().includes(artist.toLowerCase()) &&
    titles.split('|').some((t) => r.trackName.toLowerCase().includes(t)) &&
    !/inst|remix|karaoke|sped up|slowed|live|acoustic|ver\.|version|edit/i.test(r.trackName));
  // 욕설 없는 판을 우선하고, 짧은 곡명(원곡)을 고른다
  const pick = matches.sort((a, b) =>
    (a.trackExplicitness === 'explicit') - (b.trackExplicitness === 'explicit') || a.trackName.length - b.trackName.length)[0];
  if (pick) {
    found.push([key, pick]);
    console.log(`ok ${key}: ${pick.artistName} - ${pick.trackName}`);
  } else {
    missing.push(`${key}: ${list.slice(0, 3).map((r) => `${r.artistName} - ${r.trackName}`).join(' / ') || '결과 없음'}`);
  }
}

for (let i = 0; i < found.length; i += 50) {
  const part = found.slice(i, i + 50);
  await wait(3_500);
  const kr = await lookup(part.map(([, r]) => r.trackId), 'KR');
  for (const [key, us] of part) add(toSong(key, us, kr.get(us.trackId)));
  await save();
}

console.log(`\n총 ${songs.length}곡 저장`);
if (missing.length) console.log('찾지 못함:\n  ' + missing.join('\n  '));
