'use client';

import { useState } from 'react';
import { authMessage, type Auth } from '@/hooks/useAuth';
import type { LegalType } from '@/lib/legal';
import { setTheme, useTheme, type Theme } from '@/lib/theme';
import Avatar from './Avatar';
import { PrevIcon } from './Icons';
import LegalSheet from './LegalSheet';
import ProfileForm from './ProfileForm';

interface Props {
  auth: Auth;
  savedCount: number;
  mineCount: number;
  onLogin: () => void;
  onOpenLibrary: (which: 'saved' | 'mine') => void;
  onSave: (nickname: string, file: File | null) => Promise<void>;
  /** 탈퇴한 뒤 이 브라우저의 기록을 정리한다 */
  onDeleted: () => void;
  onNotice: (message: string) => void;
  onClose: () => void;
}

const THEMES: { id: Theme; label: string }[] = [{ id: 'dark', label: '다크' }, { id: 'light', label: '화이트' }];

export default function ProfilePage({ auth, savedCount, mineCount, onLogin, onOpenLibrary, onSave, onDeleted, onNotice, onClose }: Props) {
  const theme = useTheme();
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const [legal, setLegal] = useState<LegalType | null>(null);
  const [busy, setBusy] = useState(false);
  const { profile, status } = auth;
  const signedIn = status === 'ready' || status === 'error';
  const member = status === 'ready' || status === 'off';

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      onNotice(authMessage(error));
    }
    setBusy(false);
  };

  const guestTitle = {
    off: '로그인 없이 사용 중',
    loading: '불러오는 중…',
    error: '계정을 확인하지 못했어요',
    out: '로그인해 주세요',
    setup: '닉네임을 정해주세요',
    ready: '',
  }[status];

  return (
    <div className="screen profile" role="dialog" aria-label="프로필">
      <header className="page-head">
        <button type="button" className="icon-button press" onClick={onClose} aria-label="지도로 돌아가기"><PrevIcon /></button>
        <h1>마이페이지</h1>
      </header>

      <div className="profile-body">
        <section className="box profile-card">
          <Avatar src={auth.photo} name={profile?.nickname} size={72} />
          <div>
            <b>{profile?.nickname ?? guestTitle}</b>
            {status === 'error' && <small>{auth.errorMessage}</small>}
          </div>
          {profile && <button type="button" className="pill press" onClick={() => setDialog('edit')}>수정</button>}
          {status === 'out' && <button type="button" className="pill press" onClick={onLogin}>로그인</button>}
          {status === 'error' && <button type="button" className="pill press" onClick={auth.retry}>다시 시도</button>}
        </section>

        <nav className="tiles" aria-label="내 음악">
          <button type="button" className="box press" onClick={() => onOpenLibrary('saved')}>
            {member && savedCount > 0 && <em>{savedCount}</em>}
            <i aria-hidden="true">🔖</i>저장한 곡
          </button>
          <button type="button" className="box press" onClick={() => onOpenLibrary('mine')}>
            {member && mineCount > 0 && <em>{mineCount}</em>}
            <i aria-hidden="true">📍</i>내 드랍
          </button>
        </nav>

        <section className="box row-card">
          <i aria-hidden="true">🌓</i>
          <span><b id="theme-label">화면 모드</b></span>
          <div className="segment" role="group" aria-labelledby="theme-label">
            {THEMES.map(({ id, label }) => (
              <button type="button" key={id} className={theme === id ? 'on' : ''} aria-pressed={theme === id} onClick={() => setTheme(id)}>{label}</button>
            ))}
          </div>
        </section>

        <div className="legal-links">
          <button type="button" className="press" onClick={() => setLegal('privacy')}>개인정보처리방침</button>
          <span aria-hidden="true">·</span>
          <button type="button" className="press" onClick={() => setLegal('terms')}>이용약관</button>
          <span aria-hidden="true">·</span>
          <button type="button" className="press weather-source-link" onClick={() => setLegal('weather')}><span aria-hidden="true">🌦️</span>날씨 데이터 출처</button>
        </div>

        {signedIn && (
          <div className="account">
            <button type="button" className="box press" disabled={busy} onClick={() => run(auth.signOut)}>로그아웃</button>
            {profile && <button type="button" className="box press danger" disabled={busy} onClick={() => setDialog('delete')}>회원 탈퇴</button>}
          </div>
        )}
      </div>

      {dialog === 'edit' && profile && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="프로필 수정" onClick={() => setDialog(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <ProfileForm nickname={profile.nickname} photo={auth.photo} email={auth.email} submitLabel="저장"
              onSubmit={async (nickname, file) => { await onSave(nickname, file); setDialog(null); }}
              onCancel={() => setDialog(null)} />
          </div>
        </div>
      )}
      {dialog === 'delete' && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="회원 탈퇴" onClick={() => setDialog(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2>정말 탈퇴할까요?</h2>
            <p className="modal-text">계정과 프로필, 남긴 드랍, 저장한 곡과 반응이 삭제되며 복구할 수 없어요.</p>
            <div className="button-pair">
              <button type="button" className="ghost-button press" disabled={busy} onClick={() => setDialog(null)}>취소</button>
              <button type="button" className="danger-button press" disabled={busy} onClick={() => run(async () => { await auth.deleteAccount(); onDeleted(); })}>{busy ? '처리 중…' : '탈퇴'}</button>
            </div>
          </div>
        </div>
      )}
      {legal && <LegalSheet type={legal} onClose={() => setLegal(null)} />}
    </div>
  );
}
