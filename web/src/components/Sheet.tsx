'use client';

import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

export type Snap = 'low' | 'half' | 'full';

interface Props {
  heights: Record<Snap, number>;
  snap: Snap;
  onSnap: (snap: Snap) => void;
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

/** 끌어서 높이를 바꾸는 하단 시트 */
export default function Sheet({ heights, snap, onSnap, header, footer, children }: Props) {
  const drag = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  const [dragHeight, setDragHeight] = useState<number | null>(null);

  function start(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, height: heights[snap], moved: false };
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) return;
    const delta = state.y - event.clientY;
    if (Math.abs(delta) > 6) state.moved = true;
    if (state.moved) setDragHeight(Math.min(heights.full, Math.max(heights.low, state.height + delta)));
  }

  function end() {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    if (!state.moved) {
      onSnap(snap === 'full' ? 'half' : snap === 'half' ? 'full' : 'half');
    } else if (dragHeight !== null) {
      const nearest = (Object.keys(heights) as Snap[]).sort((a, b) => Math.abs(heights[a] - dragHeight) - Math.abs(heights[b] - dragHeight))[0];
      onSnap(nearest);
    }
    setDragHeight(null);
  }

  return (
    <section className={`sheet ${dragHeight === null ? '' : 'dragging'}`} style={{ height: dragHeight ?? heights[snap] }}>
      <div className="sheet-grip" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        <button
          type="button"
          className="handle"
          aria-label={snap === 'full' ? '목록 접기' : '목록 펼치기'}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSnap(snap === 'full' ? 'half' : 'full')}
        />
        {header}
      </div>
      <div className="sheet-body">{children}</div>
      <div className="sheet-foot">{footer}</div>
    </section>
  );
}
