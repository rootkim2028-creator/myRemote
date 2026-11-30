// 네이버 지도 스크립트 불러오기와 거리 계산
export const STYLE_ID = process.env.NEXT_PUBLIC_NAVER_STYLE_ID;

type MapsReady = { jsContentLoaded?: boolean; onJSContentLoaded?: () => void };

let loading: Promise<void> | null = null;

export function loadNaver(clientId: string): Promise<void> {
  if (window.naver?.maps?.Map) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    // 커스텀 스타일(어두운 지도)은 GL 서브 모듈에서만 적용된다
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(clientId)}${STYLE_ID ? '&submodules=gl' : ''}`;
    script.onload = () => {
      const maps = window.naver?.maps as unknown as MapsReady | undefined;
      if (!maps) return reject(new Error('naver maps missing'));
      if (!STYLE_ID || maps.jsContentLoaded) resolve();
      else maps.onJSContentLoaded = () => resolve();
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('naver script failed'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export const METERS_PER_DEGREE = 111_320;
export const lngScale = (lat: number) => METERS_PER_DEGREE * Math.cos((lat * Math.PI) / 180);

/** 지도 화면 가로에 보이는 실제 거리(m) */
export function viewWidth(map: naver.maps.Map) {
  const box = map.getBounds() as naver.maps.LatLngBounds;
  return (box.getNE().lng() - box.getSW().lng()) * lngScale(map.getCenter().y);
}

/** 원하는 가로 거리에 맞는 확대값. 투영법에 기대지 않고 지금 화면을 기준으로 계산한다. */
export function zoomFor(map: naver.maps.Map, meters: number) {
  const zoom = map.getZoom() + Math.log2(viewWidth(map) / meters);
  return STYLE_ID ? zoom : Math.round(zoom); // 기본(이미지) 지도는 정수 단계만 쓴다
}
