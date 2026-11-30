// 한 줄 메모 길이: 한글 20자, 영문 40자.
// 영문·숫자·공백·기호는 1칸, 한글 등 그 밖의 글자는 2칸으로 세어 합이 40칸 이하.
export const MEMO_LIMIT = 40;

const unitsOf = (char: string) => (char.codePointAt(0)! < 128 ? 1 : 2);

export const memoUnits = (text: string) => [...text].reduce((sum, char) => sum + unitsOf(char), 0);

/** 한도를 넘는 뒷부분을 잘라낸다 */
export function clipMemo(text: string) {
  let units = 0;
  let result = '';
  for (const char of text) {
    units += unitsOf(char);
    if (units > MEMO_LIMIT) break;
    result += char;
  }
  return result;
}

// 입력 검사: AI를 부르기 전에 코드로 거를 수 있는 것 (운영 정책의 P04, P10).
// 브라우저의 검사는 우회할 수 있으므로, 공유 DB를 붙이면 서버에서도 같은 함수로 검사한다.
export const REPEAT_WINDOW_MS = 10 * 60 * 1000;
export const REPEAT_LIMIT = 3; // 같은 문구를 이 횟수째 남기려 하면 막는다

export interface MemoIssue {
  code: 'P04' | 'P10';
  message: string;
}

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+/i;
// http, www로 시작하거나 흔한 도메인 끝자리가 붙은 주소
const LINK = /(https?:\/\/|www\.)\S|[\p{L}\p{N}-]+\.(com|net|org|kr|io|me|ly|gg|shop|link|xyz|info|app|dev|tv)(?![a-z0-9])/iu;
// 휴대전화·지역번호(0으로 시작), +82, 15xx·16xx·18xx 대표번호
const PHONE = /(?<!\d)(?:(?:\+82[-.\s]*|0)\d{1,2}[-.\s)]*\d{3,4}[-.\s]*\d{4}|1[568]\d{2}-\d{4})(?!\d)/;

const sameText = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

/** 문제가 있으면 이유를, 없으면 null. mine은 내가 앞서 남긴 메모들 */
export function checkMemo(text: string, mine: { memo: string; createdAt: number }[] = [], now = Date.now()): MemoIssue | null {
  const value = text.normalize('NFKC').trim(); // 전각 숫자·기호도 같게 본다
  if (!value) return null;
  if (EMAIL.test(value)) return { code: 'P04', message: '이메일 주소는 메모에 남길 수 없어요.' };
  if (PHONE.test(value)) return { code: 'P04', message: '전화번호는 메모에 남길 수 없어요.' };
  if (LINK.test(value)) return { code: 'P10', message: '링크는 메모에 남길 수 없어요.' };
  const repeats = mine.filter((d) => now - d.createdAt < REPEAT_WINDOW_MS && sameText(d.memo) === sameText(value)).length;
  if (repeats >= REPEAT_LIMIT - 1) return { code: 'P10', message: '같은 메모를 짧은 시간에 반복해서 남길 수 없어요.' };
  return null;
}
