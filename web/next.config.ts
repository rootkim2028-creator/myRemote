import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(process.cwd(), '..'),
  outputFileTracingIncludes: { '/api/memo-review': ['../dropin_memo_policy.md'] },
  agentRules: false, // next dev가 AI 안내 파일(AGENTS.md)을 자동으로 만들지 않게 함
  devIndicators: false, // 화면 왼쪽 아래의 개발용 표시가 버튼을 가려서 끔
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
