// 위치가 막혔을 때 기기에 맞는 해결 방법. 기기의 위치 서비스와 브라우저의 사이트 허용이 모두 켜져야 한다.
export interface LocationHelp {
  title: string;
  steps: string[];
}

/** userAgent와 터치 지점 수로 지금 쓰는 환경을 고른다 */
export function locationHelp(agent: string, touchPoints = 0): LocationHelp {
  if (/KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|Electron|Code\//i.test(agent)) {
    return { title: '이 화면에서는 위치를 켜기 어려워요', steps: ['Safari나 Chrome에서 이 주소를 다시 열어주세요'] };
  }
  const ios = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
  if (ios) {
    return { title: '아이폰·아이패드', steps: [
      '설정 → 개인정보 보호 및 보안 → 위치 서비스를 켜요',
      '같은 목록의 ‘Safari 웹사이트’(Chrome은 ‘Chrome’)를 ‘앱을 사용하는 동안’으로 바꿔요',
      '주소창 메뉴 → 웹사이트 설정 → 위치 → 허용',
    ] };
  }
  if (/Android/.test(agent)) {
    return { title: '안드로이드', steps: [
      '화면 위를 내려 ‘위치’를 켜요',
      '설정 → 애플리케이션 → 쓰는 브라우저 → 권한 → 위치 → 허용',
      '주소창 왼쪽 아이콘 → 권한 → 위치 → 허용',
    ] };
  }
  if (/Macintosh/.test(agent)) {
    return { title: '맥', steps: [
      '시스템 설정 → 개인정보 보호 및 보안 → 위치 서비스를 켜요',
      '아래 목록에서 지금 쓰는 브라우저(Chrome·Safari)를 켜요',
      'Chrome은 주소창 왼쪽 아이콘, Safari는 설정 → 웹사이트 → 위치에서 허용',
    ] };
  }
  return { title: '컴퓨터', steps: ['컴퓨터 설정에서 위치 서비스를 켜요', '주소창 왼쪽 아이콘 → 위치 → 허용'] };
}
