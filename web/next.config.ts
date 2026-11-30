import type { NextConfig } from "next";
import path from "node:path";

// 파이썬 백엔드를 쓰려면 BACKEND_URL에 주소를 넣는다. 비어 있으면 Next.js 안의 서버 코드(src/app/api)를 쓴다.
const backend = process.env.BACKEND_URL?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingRoot: path.resolve(process.cwd(), '..'),
  outputFileTracingIncludes: { '/api/memo-review': ['../dropin_memo_policy.md'] },
  agentRules: false, // next dev가 AI 안내 파일(AGENTS.md)을 자동으로 만들지 않게 함
  devIndicators: false, // 화면 왼쪽 아래의 개발용 표시가 버튼을 가려서 끔
  cacheComponents: true,
  partialPrefetching: true,
  ...(backend && {
    // 화면 코드는 그대로 두고 /api 요청만 파이썬 서버로 넘긴다
    async rewrites() {
      return {
        beforeFiles: ["search", "memo-review", "me", "me/:path*", "drops", "drops/:path*"].map((name) => ({ source: `/api/${name}`, destination: `${backend}/api/${name}` })),
        afterFiles: [],
        fallback: [],
      };
    },
  }),
};

export default nextConfig;
