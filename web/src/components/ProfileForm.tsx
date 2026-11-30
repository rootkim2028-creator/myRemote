'use client';

import { useEffect, useMemo, useState } from 'react';
import { authMessage } from '@/hooks/useAuth';
import Avatar from './Avatar';
import { CameraIcon } from './Icons';

interface Props {
  nickname: string;
  photo: string | null;
  email?: string;
  submitLabel: string;
  /** 닉네임을 저장한다. file이 있으면 사진도 올린다 */
  onSubmit: (nickname: string, file: File | null) => Promise<void>;
  onCancel: () => void;
  cancelLabel?: string;
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX = 12;

/** 처음 닉네임 정하기와 프로필 수정에서 함께 쓰는 입력 */
export default function ProfileForm({ nickname, photo, email, submitLabel, onSubmit, onCancel, cancelLabel = '취소' }: Props) {
  const [name, setName] = useState(nickname);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const length = [...name.trim()].length;
  const unchanged = Boolean(nickname) && name.trim() === nickname && !file;

  const pick = (next: File | undefined) => {
    if (!next) return;
    if (!TYPES.includes(next.type)) return setError(authMessage('IMAGE_FORMAT'));
    if (next.size > 4 * 1024 * 1024) return setError(authMessage('IMAGE_TOO_LARGE'));
    setError('');
    setFile(next);
  };

  return (
    <form className="profile-form" onSubmit={async (e) => {
      e.preventDefault();
      if (length < 2 || unchanged || busy) return;
      setBusy(true);
      setError('');
      try {
        await onSubmit(name.trim(), file);
      } catch (e2) {
        setError(authMessage(e2));
        setBusy(false);
      }
    }}>
      <label className="photo-pick press">
        <span className="photo-frame">
          <Avatar src={preview ?? photo} name={name.trim()} size={88} />
          <span className="photo-badge" aria-hidden="true"><CameraIcon /></span>
        </span>
        <span>사진을 눌러서 변경</span>
        <input type="file" accept={TYPES.join(',')} onChange={(e) => pick(e.target.files?.[0])} />
      </label>

      {email && (
        <div className="login-info">
          <b>LOGIN</b>
          <p><i>Google</i><span>{email}</span></p>
        </div>
      )}

      <div className="field">
        <p><label htmlFor="nickname">닉네임</label><small>{length}/{MAX}</small></p>
        <input id="nickname" className="memo" value={name} maxLength={MAX} onChange={(e) => setName(e.target.value)} placeholder="닉네임을 입력해주세요" autoComplete="off" />
      </div>
      {error && <p className="memo-issue" role="alert">{error}</p>}

      <div className="button-pair">
        <button type="button" className="ghost-button press" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
        <button type="submit" className="primary press" disabled={length < 2 || unchanged || busy}>{busy ? '저장 중…' : submitLabel}</button>
      </div>
    </form>
  );
}
