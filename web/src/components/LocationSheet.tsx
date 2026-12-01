'use client';

import { useEffect, useRef, useState } from 'react';
import type { MyLocation } from '@/hooks/useLocation';
import { locationHelp } from '@/lib/locationHelp';

const CHECK_MS = 900; // 바로 같은 결과가 와도 확인하는 모습을 보여주는 시간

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
  denied: { title: '위치가 꺼져 있어요', text: '위치를 허용해야 노래를 남길 수 있어요. 아래 순서대로 켜주세요.' },
  unavailable: { title: '위치를 찾지 못했어요', text: '휴대폰의 위치 서비스를 켜고 다시 시도해주세요.' },
};

/** 위치 허용을 안내하는 창. 브라우저의 허용 창은 '위치 허용하기'를 누르면 뜬다 */
export default function LocationSheet({ location, forDrop, onClose }: Props) {
  const { status: real, start } = location;
  // '다시 확인'을 눌렀을 때: 잠깐 확인 중으로 보여주고, 그래도 막혀 있으면 알려준다
  const [checking, setChecking] = useState(false);
  const [retried, setRetried] = useState(0);
  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => setChecking(false), CHECK_MS);
    return () => clearTimeout(timer);
  }, [checking, retried]);
  const status = checking && real !== 'on' ? 'asking' : real;
  const { title, text } = checking && real !== 'on' ? { title: '확인하고 있어요', text: '위치 설정을 다시 확인하는 중이에요.' } : COPY[status];
  const [help] = useState(() => locationHelp(navigator.userAgent, navigator.maxTouchPoints));
  const stillOff = retried > 0 && (status === 'denied' || status === 'unavailable');

  const ask = () => {
    if (real !== 'idle') {
      setChecking(true);
      setRetried((n) => n + 1);
    }
    start();
  };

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
        {stillOff && (
          // key가 바뀌면 흔들리는 동작이 다시 시작된다
          <p key={retried} className="location-still" role="alert">아직 꺼져 있어요. 설정을 바꿨다면 <b>새로고침</b>해 주세요.</p>
        )}
        {(status === 'denied' || status === 'unavailable') && (
          <div className="location-help">
            <b>{help.title}</b>
            <ol>{help.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </div>
        )}

        {status !== 'on' && (
          <div className="location-actions">
            <button type="button" className="primary press" disabled={status === 'asking'} onClick={stillOff ? () => window.location.reload() : ask}>
              {status === 'idle' ? '위치 허용하기' : status === 'asking' ? '확인 중…' : stillOff ? '새로고침' : '다시 확인'}
            </button>
            {stillOff && <button type="button" className="outline-button press" onClick={ask}>다시 확인</button>}
            <button type="button" className="outline-button press" onClick={onClose}>{forDrop ? '닫기' : '나중에'}</button>
          </div>
        )}
      </div>
    </div>
  );
}
