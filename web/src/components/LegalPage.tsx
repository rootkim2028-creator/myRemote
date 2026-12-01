import Link from 'next/link';
import { LEGAL, type LegalType } from '@/lib/legal';

const OTHER: Record<LegalType, LegalType> = { privacy: 'terms', terms: 'privacy' };

/** 주소로 바로 여는 약관 페이지. 글은 앱의 팝업(LegalSheet)과 함께 lib/legal.ts를 쓴다 */
export default function LegalPage({ type }: { type: LegalType }) {
  const { title, sections } = LEGAL[type];
  return (
    <main className="legal-page">
      <article>
        <header>
          <Link href="/" className="legal-brand">Dropin<em>.</em></Link>
          <b>초안 · 시행 전</b>
          <h1>{title}</h1>
        </header>
        <div className="legal-body">
          {sections.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              {section.lines.map((line) => <p key={line}>{line}</p>)}
            </section>
          ))}
        </div>
        <nav>
          <Link href={`/${OTHER[type]}`}>{LEGAL[OTHER[type]].title}</Link>
          <Link href="/">지도로 가기</Link>
        </nav>
      </article>
    </main>
  );
}
