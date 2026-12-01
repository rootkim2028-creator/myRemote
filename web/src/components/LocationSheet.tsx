'use client';

import { useEffect, useRef } from 'react';
import type { MyLocation } from '@/hooks/useLocation';

interface Props {
  location: MyLocation;
  /** 노래를 남기려다 열렸는지 */
  forDrop: boolean;
  onClose: () => void;
}

const COPY = {
  idle: { title: '내 위치를 켜주세요', text: '노래는 위치를 허용해야 남길 수 있어요.' },
  asking: { title: '허용을 눌러주세요', text: '화면에 뜬 위치 허용 창에서 ‘허용’을 선택해주세요.' },
  on: { title: '위치를 찾았어요', text: '지도에서 내 위치를 확인해보세요.' },
  denied: { title: '위치가 꺼져 있어요', text: '위치를 허용하지 않으면 노래를 남길 수 없어요. 아래에서 켠 뒤 다시 확인해주세요.' },
  unavailable: { title: '위치를 찾지 못했어요', text: '휴대폰의 위치 서비스를 켜고 다시 시도해주세요.' },
};

/** 위치 허용을 안내하는 창. 브라우저의 허용 창은 '위치 허용하기'를 누르면 뜬다 */
export default function LocationSheet({ location, forDrop, onClose }: Props) {
  const { status, start } = location;
  const { title, text } = COPY[status];

  // 찾으면 잠깐 보여준 뒤 닫는다. 위치가 갱신될 때마다 기다리는 시간이 처음부터 다시 가지 않게 닫는 함수는 따로 들고 있는다
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (status !== 'on') return;
    const timer = setTimeout(() => close.current(), 900);
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="위치 허용">
      <div className="modal-box location-box">
        <div className={`location-art ${status}`} aria-hidden="true">
          <i /><i /><i />
          <span className="location-art-pin"><span /></span>
        </div>
        <h2>{title}</h2>
        <p className="modal-text" role="status">{text}</p>

        {status === 'idle' && (
          <ul className="location-points">
            <li>지도에 <b>내 위치</b> 핀이 떠요</li>
            <li>노래를 남기면 핀을 놓을 자리를 고를 수 있어요</li>
          </ul>
        )}
        {status === 'denied' && (
          <dl className="location-help">
            <dt>아이폰 Safari</dt>
            <dd>주소창의 <b>ᴀA</b> → 웹 사이트 설정 → 위치 → 허용</dd>
            <dt>안드로이드·PC Chrome</dt>
            <dd>주소창 왼쪽 아이콘 → 권한(사이트 설정) → 위치 → 허용</dd>
            <dt>카카오톡·인스타에서 열었다면</dt>
            <dd>Safari나 Chrome으로 다시 열어주세요</dd>
          </dl>
        )}

        {status !== 'on' && (
          <div className="location-actions">
            <button type="button" className="primary press" disabled={status === 'asking'} onClick={start}>
              {status === 'idle' ? '위치 허용하기' : status === 'asking' ? '기다리는 중…' : '다시 확인'}
            </button>
            <button type="button" className="outline-button press" onClick={onClose}>{forDrop ? '닫기' : '나중에'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
