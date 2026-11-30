// 직접적인 종결 표현만 즉시 검사한다. 부정문과 인용은 문맥 판정에 맡긴다.
export function hasDirectCrisisExpression(memo: string) {
  const text = memo.normalize('NFKC').replace(/[\s\u200b-\u200d\ufeff]/gu, '');
  return /(?:죽고|자살하고|자해하고)싶(?:습니다|어요|네요|다|어|네)(?:[.!?…~ㅠㅜㅋㅎ]+|$)/u.test(text);
}

export const memoRevisionHint = '이 표현은 한줄평에 공개할 수 없어요. 지금의 기분을 다른 말로 적거나 메모 없이 곡을 남겨주세요.';

/** 운영 원칙 5장의 안내 문구. 작성자에게만 보여준다 */
export const crisisHelp = '힘든 마음이 느껴져요. 이야기 나눌 곳이 필요하면 자살예방상담전화 109(24시간)에 연락해 보세요.';
