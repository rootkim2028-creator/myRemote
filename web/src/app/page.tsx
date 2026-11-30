'use client';

import dynamic from 'next/dynamic';

// 지도·오디오·localStorage를 쓰므로 브라우저에서만 그린다
const App = dynamic(() => import('@/components/App'), { ssr: false, loading: () => <main className="app" /> });

export default function Home() {
  return <App />;
}
