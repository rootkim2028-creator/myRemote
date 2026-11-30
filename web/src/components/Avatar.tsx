'use client';

import { useState } from 'react';
import { PersonIcon } from './Icons';

/** 프로필 사진. 사진이 없거나 못 불러오면 이름의 첫 글자, 로그인 전에는 사람 모양 */
export default function Avatar({ src, name, size = 32 }: { src?: string | null; name?: string; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src && broken !== src
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
        : name ? [...name][0] : <PersonIcon />}
    </span>
  );
}
