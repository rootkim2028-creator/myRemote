/**
 * 지도 위의 '내 위치' 표시.
 * 큰 핀은 아래 끝이 위치를, 작은 모양(compact)은 점의 가운데가 위치를 가리킨다.
 */
export default function MyPin({ photo, compact }: { photo?: string | null; compact: boolean }) {
  if (compact) {
    return (
      <div className="me-dot" role="img" aria-label="내 위치">
        <i aria-hidden="true" />
        <span className="me-label">내 위치</span>
      </div>
    );
  }
  return (
    <div className="me-pin" role="img" aria-label="내 위치">
      <span className="me-ripple" aria-hidden="true"><i /><i /></span>
      <span className="me-body">
        <span className="me-label">내 위치</span>
        <span className="me-head">
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={photo} alt="" referrerPolicy="no-referrer" />
            : <i />}
        </span>
        <span className="me-tail" />
      </span>
    </div>
  );
}
