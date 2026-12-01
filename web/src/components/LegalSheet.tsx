'use client';

import { LEGAL, type LegalType } from '@/lib/legal';
import { CloseIcon } from './Icons';

/** 약관 전문을 아래에서 올라오는 시트로 보여준다 */
export default function LegalSheet({ type, onClose }: { type: LegalType; onClose: () => void }) {
  const { title, sections } = LEGAL[type];
  return (
    <div className="legal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { e.stopPropagation(); onClose(); }}>
      <div className="legal-box" onClick={(e) => e.stopPropagation()}>
        <header>
          <div>
              <b>{type === 'weather' ? '데이터 안내' : '초안 · 시행 전'}</b>
            <h2>{title}</h2>
          </div>
          <button type="button" className="round-close press" onClick={onClose} aria-label="닫기"><CloseIcon /></button>
        </header>
        <div className="legal-body">
          {sections.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              {section.lines.map((line) => <p key={line}>{line}</p>)}
            </section>
          ))}
          {type === 'weather' && (
            <section>
              <h3>출처 및 라이선스</h3>
              <p>날씨 데이터: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · 비·눈 효과용으로 분류 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
            </section>
          )}
        </div>
        <div className="legal-foot">
          <button type="button" className="ghost-button press" onClick={onClose}>확인</button>
        </div>
      </div>
    </div>
  );
}
