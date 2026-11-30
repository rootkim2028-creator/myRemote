'use client';

import { useState } from 'react';
import FallbackView from './FallbackView';
import MapboxView from './MapboxView';
import NaverView from './NaverView';
import type { MapViewProps } from './types';

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const NAVER_ID = process.env.NEXT_PUBLIC_NAVER_CLIENT_ID;

/** 주소의 ?map=naver | ?map=mapbox 가 우선, 없으면 환경 변수, 그것도 없으면 mapbox */
function pickProvider() {
  const asked = new URLSearchParams(window.location.search).get('map') ?? process.env.NEXT_PUBLIC_MAP_PROVIDER;
  return asked === 'naver' ? 'naver' : 'mapbox';
}

export default function MapView(props: MapViewProps) {
  const [provider] = useState(pickProvider);
  const [failed, setFailed] = useState(false);

  if (provider === 'naver') {
    if (!NAVER_ID) return <FallbackView {...props} notice="네이버 Client ID를 넣으면 네이버 지도가 보여요" />;
    if (failed) return <FallbackView {...props} notice="네이버 Client ID와 웹 서비스 URL을 확인해주세요" />;
    return <NaverView {...props} clientId={NAVER_ID} onFail={() => setFailed(true)} />;
  }
  if (!MAPBOX_TOKEN) return <FallbackView {...props} notice="Mapbox 토큰을 넣으면 실제 지도가 보여요" />;
  if (failed) return <FallbackView {...props} notice="Mapbox 토큰을 확인해주세요" />;
  return <MapboxView {...props} token={MAPBOX_TOKEN} onFail={() => setFailed(true)} />;
}
