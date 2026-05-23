"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navigation() {
  const pathname = usePathname();

  // URLに基づいてアクティブなタブを判定
  const isActive = (path: string) => {
    if (path === '/' && pathname !== '/') return false;
    return pathname.startsWith(path) && path !== '/' || (path === '/' && pathname === '/');
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-[1000] pb-safe">
      <div className="flex justify-around items-center h-16 max-w-md mx-auto">
        
        {/* マップ（ホーム） */}
        <Link href="/" className={`flex flex-col items-center justify-center w-full h-full transition-colors ${isActive('/') ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-600'}`}>
          <svg className="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
          <span className="text-[10px] font-bold">マップ</span>
        </Link>

        {/* スポット一覧 */}
        <Link href="/spots" className={`flex flex-col items-center justify-center w-full h-full transition-colors ${isActive('/spots') ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-600'}`}>
          <svg className="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
          <span className="text-[10px] font-bold">スポット</span>
        </Link>

        {/* マイページ */}
        <Link href="/mypage" className={`flex flex-col items-center justify-center w-full h-full transition-colors ${isActive('/mypage') ? 'text-emerald-600' : 'text-gray-400 hover:text-gray-600'}`}>
          <svg className="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
          <span className="text-[10px] font-bold">マイページ</span>
        </Link>

      </div>
    </nav>
  );
}
