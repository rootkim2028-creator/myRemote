'use client';

import { useEffect, useState } from 'react';
import type { Song } from '@/lib/types';
import { SpotifyIcon } from './Icons';

type Connection = 'loading' | 'setup' | 'disconnected' | 'connected';
type ExportResult = {
  playlistUrl: string | null;
  matchedCount: number;
  totalCount: number;
  unmatched: { title: string; artist: string }[];
};

const ERROR_MESSAGES: Record<string, string> = {
  RATE_LIMIT: 'Spotify 요청이 많아요. 잠시 후 다시 시도해주세요.',
  SPOTIFY_PERMISSION: 'Spotify가 요청을 거부했어요. Development Mode에서는 앱 소유자의 Premium과 연결 계정의 허용 목록 등록이 필요해요. 설정 후 다시 연결해주세요.',
  SPOTIFY_SEARCH_FAILED: 'Spotify에서 곡을 찾지 못했어요. 잠시 후 다시 시도해주세요.',
  PLAYLIST_CREATE_FAILED: 'Spotify 플레이리스트를 만들지 못했어요.',
  TRACKS_ADD_FAILED: '플레이리스트는 만들었지만 일부 곡을 추가하지 못했어요.',
  SPOTIFY_UNAVAILABLE: 'Spotify 연결이 원활하지 않아요. 잠시 후 다시 시도해주세요.',
  NOT_CONNECTED: 'Spotify 연결이 만료됐어요. 다시 연결해주세요.',
};

const COVERS = 5; // 미리 보여줄 앨범 수

export default function SpotifyExportPanel({ songs }: { songs: Song[] }) {
  const [connection, setConnection] = useState<Connection>('loading');
  const [playlistName, setPlaylistName] = useState('Dropin 저장 곡');
  const [isPublic, setIsPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [partialPlaylistUrl, setPartialPlaylistUrl] = useState('');
  const [result, setResult] = useState<ExportResult | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/spotify/status', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('status');
        return response.json();
      })
      .then((status) => { if (active) setConnection(!status.configured ? 'setup' : status.connected ? 'connected' : 'disconnected'); })
      .catch(() => { if (active) setConnection('disconnected'); });
    return () => { active = false; };
  }, []);

  const connect = () => { window.location.assign('/api/spotify/connect'); };
  const exportSongs = async () => {
    setBusy(true);
    setError('');
    setPartialPlaylistUrl('');
    setResult(null);
    try {
      const response = await fetch('/api/spotify/export', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playlistName, isPublic, songs: songs.map(({ title, artist, titleUs, artistUs, isrc, durationMs }) => ({ title, artist, titleUs, artistUs, isrc, durationMs })) }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.error === 'NOT_CONNECTED') setConnection('disconnected');
        if (typeof data.playlistUrl === 'string') setPartialPlaylistUrl(data.playlistUrl);
        setError(ERROR_MESSAGES[data.error] ?? 'Spotify 내보내기에 실패했어요. 설정을 확인해주세요.');
        return;
      }
      setResult(data as ExportResult);
    } catch {
      setError('Spotify 내보내기에 실패했어요. 네트워크를 확인해주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="spotify-export" aria-label="Spotify에서 모아 듣기">
      <div className="spotify-export-head">
        <span className="spotify-mark" aria-hidden="true"><SpotifyIcon /></span>
        <div><b>Spotify에서 모아 듣기</b><span>{songs.length ? `저장한 ${songs.length}곡을 플레이리스트 하나로 담아요` : '저장한 곡을 플레이리스트 하나로 담아요'}</span></div>
        {connection === 'connected' && <span className="spotify-connected">연결됨</span>}
      </div>

      {songs.length > 0 && <div className="spotify-covers" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {songs.slice(0, COVERS).map((song, index) => <img key={`${song.title}-${index}`} src={song.artwork} alt="" />)}
        {songs.length > COVERS && <em>+{songs.length - COVERS}</em>}
      </div>}

      {connection === 'setup' ? (
        <p className="spotify-export-note">Spotify Client ID와 Redirect URI를 <code>web/.env.local</code>에 설정하면 연결할 수 있어요.</p>
      ) : !songs.length ? (
        <button type="button" className="spotify-primary" disabled>곡을 저장하면 만들 수 있어요</button>
      ) : connection === 'loading' ? (
        <p className="spotify-export-note" role="status">Spotify 연결 상태 확인 중…</p>
      ) : connection === 'disconnected' ? (
        <button type="button" className="spotify-primary press" onClick={connect}>Spotify 연결하기</button>
      ) : (
        <>
          <label className="spotify-playlist-name">플레이리스트 이름
            <input value={playlistName} onChange={(event) => setPlaylistName(event.target.value.slice(0, 100))} maxLength={100} />
          </label>
          <label className="spotify-public-option"><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />공개 플레이리스트로 만들기</label>
          <button type="button" className="spotify-primary press" disabled={busy || !playlistName.trim()} onClick={exportSongs}>
            {busy ? 'Spotify에서 곡을 찾는 중…' : '플레이리스트 만들기'}
          </button>
        </>
      )}

      {error && <p className="spotify-export-error" role="alert">{error}</p>}
      {partialPlaylistUrl && <a className="spotify-partial-link" href={partialPlaylistUrl} target="_blank" rel="noopener noreferrer">생성된 플레이리스트 열기</a>}
      {result && <div className="spotify-export-result" role="status">
        <b>{result.matchedCount}/{result.totalCount}곡을 추가했어요</b>
        {result.playlistUrl && <a className="spotify-open" href={result.playlistUrl} target="_blank" rel="noopener noreferrer">Spotify에서 듣기</a>}
        {result.unmatched.length > 0 && <details>
          <summary>Spotify에서 찾지 못한 곡 {result.unmatched.length}개</summary>
          <ul>{result.unmatched.map((song, index) => <li key={`${song.title}-${index}`}>{song.title} · {song.artist}</li>)}</ul>
        </details>}
      </div>}
    </section>
  );
}
