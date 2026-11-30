'use client';

import type { Song } from '@/lib/types';
import SpotifyExportPanel from './SpotifyExportPanel';

/** 곡 화면의 Spotify 버튼으로 여는 팝업. 만드는 중에 실수로 닫히지 않게 바깥을 눌러도 닫지 않는다 */
export default function SpotifySheet({ songs, onClose }: { songs: Song[]; onClose: () => void }) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Spotify에서 모아 듣기">
      <div className="modal-box">
        <SpotifyExportPanel songs={songs} />
        <button type="button" className="outline-button press" onClick={onClose}>닫기</button>
      </div>
    </div>
  );
}
