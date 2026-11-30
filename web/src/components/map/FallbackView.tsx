// Mapbox 토큰이 없거나 틀릴 때의 대체 화면. 지도 없이 무드 표시와 풍선만 배치한다.
import { spot } from '@/lib/geo';
import Balloon from './Balloon';
import MoodSpot from './MoodSpot';
import type { MapViewProps } from './types';

export default function FallbackView({ spaces, spaceId, level, insets, drops, songs, playingId, freshId, awayId, onTap, onBlank, onGo, notice }: MapViewProps & { notice: string }) {
  const here = spaces.find((s) => s.space.id === spaceId)!;
  const inset = insets[level];
  return (
    <div className="fallback" onClick={(e) => { if (!(e.target as Element).closest('button')) onBlank(); }}>
      <div className="fallback-stage" style={{ top: inset.top, bottom: inset.bottom }}>
        {level === 'inside' ? (
          <div className="fallback-area">
            {drops.map((drop, index) => {
              const { x, y } = spot(index);
              return (
                <div key={drop.id} className="fallback-spot" style={{ left: `${50 + x * 50}%`, top: `${50 + y * 50}%`, zIndex: playingId === drop.id ? 2 : 1 }}>
                  <Balloon drop={drop} song={songs.get(drop.songId)!} index={index} playing={playingId === drop.id} fresh={freshId === drop.id} away={awayId === drop.id} onTap={onTap} />
                </div>
              );
            })}
          </div>
        ) : (
          <MoodSpot space={here.space} mood={here.mood} count={here.count} representativeArtwork={here.representativeArtwork} onEnter={() => onGo(spaceId, 'inside')} />
        )}
      </div>
      <p className="fallback-notice" style={{ bottom: inset.bottom - 8 }}>{notice}</p>
    </div>
  );
}
