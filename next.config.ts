import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 開発中、スマホ（別のIP）からフォントや画像を正しく読み込めるように許可する設定
  allowedDevOrigins: ['192.168.0.178'],
  // Leafletマップの「Map container is being reused」エラー（開発時の2重描画問題）を回避
  reactStrictMode: false,
};

export default nextConfig;
