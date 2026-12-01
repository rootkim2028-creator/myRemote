'use client';

import { useState } from 'react';
import { authMessage, type Auth } from '@/hooks/useAuth';
import type { LegalType } from '@/lib/legal';
import LegalSheet from './LegalSheet';

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
    <path fill="#FBBC05" d="M3.96 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
  </svg>
);

const Check = ({ on }: { on: boolean }) => (
  <span className={`check ${on ? 'on' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 18 18"><path d="M5 9.2l2.4 2.4L13 6" /></svg>
  </span>
);

type ConsentType = Exclude<LegalType, 'weather'>;

const ITEMS: { type: ConsentType; label: string }[] = [
  { type: 'privacy', label: '개인정보처리방침 동의 (필수)' },
  { type: 'terms', label: '이용약관 동의 (필수)' },
];

/** 로그인이 필요한 행동을 눌렀을 때 뜨는 창. onStart는 Google 화면으로 떠나기 직전에 부른다 */
export default function LoginSheet({ auth, reason, onStart, onClose }: { auth: Auth; reason: string; onStart: () => void; onClose: () => void }) {
  const [agreed, setAgreed] = useState<Record<ConsentType, boolean>>({ privacy: false, terms: false });
  const [reading, setReading] = useState<LegalType | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const all = agreed.privacy && agreed.terms;

  const start = async () => {
    setBusy(true);
    setError('');
    onStart();
    try {
      await auth.signInWithGoogle();
    } catch (e) {
      setError(authMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="로그인" onClick={onClose}>
      <div className="modal-box login" onClick={(e) => e.stopPropagation()}>
        <div className="modal-icon" aria-hidden="true">🎧</div>
        <h2>로그인하고 시작해요</h2>
        <p className="modal-text">{reason}</p>

        <div className="consent">
          <button type="button" className="consent-all" role="checkbox" aria-checked={all} onClick={() => setAgreed({ privacy: !all, terms: !all })}>
            <Check on={all} />모두 동의합니다
          </button>
          {ITEMS.map(({ type, label }) => (
            <div className="consent-row" key={type}>
              <button type="button" role="checkbox" aria-checked={agreed[type]} onClick={() => setAgreed((a) => ({ ...a, [type]: !a[type] }))}>
                <Check on={agreed[type]} />{label}
              </button>
              <button type="button" className="consent-view" onClick={() => setReading(type)} aria-label={`${label} 내용 보기`}>보기</button>
            </div>
          ))}
        </div>

        <button type="button" className="google-button press" disabled={!all || busy} onClick={start}><GoogleMark />Google로 로그인하기</button>
        {error && <p className="memo-issue" role="alert">{error}</p>}
        <button type="button" className="outline-button press" onClick={onClose}>로그인 없이 둘러보기</button>
      </div>
      {reading && <LegalSheet type={reading} onClose={() => setReading(null)} />}
    </div>
  );
}
