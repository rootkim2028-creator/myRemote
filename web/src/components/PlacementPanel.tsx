import { PinIcon, TargetIcon } from './Icons';

interface Props {
  place: string;
  /** 학교 밖으로 옮기려 했으면 1 */
  blocked: number;
  /** 내 위치가 이 학교 안이면 그곳으로 보내는 동작 */
  onUseMine?: () => void;
  onConfirm: () => void;
}

/** 노래를 남긴 뒤 핀 놓을 자리를 고르는 아래 판 */
export default function PlacementPanel({ place, blocked, onUseMine, onConfirm }: Props) {
  return (
    <section className="placement" role="dialog" aria-label="핀 위치 정하기">
      <span className="placement-grip" aria-hidden="true" />
      <h2><PinIcon />핀을 움직일 수 있어요</h2>
      {/* key가 바뀌면 흔들리는 동작이 다시 시작된다 */}
      <p key={blocked} className={blocked ? 'blocked' : ''} role="status">
        {blocked ? `${place} 밖으로는 옮길 수 없어요` : `${place} 안에서 핀을 끌거나 원하는 곳을 눌러주세요`}
      </p>
      <small>놓은 위치는 다른 사람에게도 보여요</small>
      <div className="placement-actions">
        {onUseMine && <button type="button" className="placement-mine press" onClick={onUseMine}><TargetIcon />내 위치로</button>}
        <button type="button" className="primary press" onClick={onConfirm}>여기에 놓기</button>
      </div>
    </section>
  );
}
