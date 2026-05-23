"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { spots } from "@/lib/spots";

type PhotoLog = {
  id: string;
  user_id: string;
  spot_id: number;
  image_url: string;
  file_path: string | null;
  is_public: boolean;
  comment: string | null;
  created_at: string;
  signedUrl?: string;
  profiles?: { nickname: string } | null;
};

export default function SpotDetails() {
  const params = useParams();
  const spotId = Number(params.id);
  const spot = spots.find(s => s.id === spotId);

  const [logs, setLogs] = useState<PhotoLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!spot) return;

    const fetchPublicPhotos = async () => {
      // 1. 公開設定の写真を取得
      const { data: logsData, error: logsError } = await supabase
        .from('photo_logs')
        .select('*')
        .eq('spot_id', spotId)
        .eq('is_public', true)
        .order('created_at', { ascending: false });

      if (logsError) {
        console.error("写真の取得に失敗しました", logsError);
        setLoading(false);
        return;
      }

      // 2. 取得した写真の投稿者のプロフィール（ニックネーム）を一括取得
      const userIds = Array.from(new Set((logsData || []).map(log => log.user_id)));
      let profilesMap: Record<string, string> = {};
      
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, nickname')
          .in('id', userIds);
          
        if (profilesData) {
          profilesMap = profilesData.reduce((acc, profile) => {
            acc[profile.id] = profile.nickname;
            return acc;
          }, {} as Record<string, string>);
        }
      }

      // 3. 写真データとニックネームを結合し、Signed URLを生成
      const logsWithUrls = await Promise.all(
        (logsData || []).map(async (log: PhotoLog) => {
          let signedUrl = log.image_url;
          
          if (log.file_path) {
            const { data: signedData, error: signedError } = await supabase.storage
              .from('photos')
              .createSignedUrl(log.file_path, 60);
              
            if (!signedError && signedData) {
              signedUrl = signedData.signedUrl;
            }
          }
          
          return { 
            ...log, 
            signedUrl,
            profiles: { nickname: profilesMap[log.user_id] || "匿名ユーザー" }
          };
        })
      );

      setLogs(logsWithUrls);
      setLoading(false);
    };

    fetchPublicPhotos();
  }, [spot, spotId]);

  if (!spot) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
        <h1 className="text-xl font-bold text-gray-800 mb-4">スポットが見つかりません</h1>
        <Link href="/" className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-bold">マップに戻る</Link>
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-20 relative">
      <header className="bg-emerald-600 text-white p-4 shadow-md sticky top-0 z-10 flex items-center">
        <Link href="/" className="mr-4 text-emerald-100 hover:text-white transition-colors">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </Link>
        <h1 className="text-xl font-bold tracking-wider truncate">{spot.name}</h1>
      </header>

      <main className="px-4 mt-6 max-w-md mx-auto">
        {/* スポット情報セクション */}
        <section className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100 mb-8">
          <div className="h-48 relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={spot.image} alt={spot.name} className="w-full h-full object-cover" />
          </div>
          <div className="p-5">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">{spot.name}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">
              {spot.description}
            </p>
          </div>
        </section>

        {/* みんなの公開写真セクション */}
        <section>
          <h3 className="text-lg font-bold text-gray-800 mb-4 border-b-2 border-emerald-500 inline-block pb-1 flex items-center">
            <svg className="w-5 h-5 mr-1 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            みんなの攻略写真
          </h3>

          {loading ? (
            <div className="flex justify-center mt-10">
              <p className="text-gray-500 animate-pulse">写真を読み込み中...</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center border border-gray-100">
              <p className="text-gray-500 mb-2 font-medium">まだ公開されている写真がありません。</p>
              <p className="text-sm text-gray-400">あなたが最初の写真を投稿してみませんか？</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {logs.map((log) => (
                <div key={log.id} className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100 flex flex-col">
                  <div className="h-32 bg-gray-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={log.signedUrl} alt="攻略写真" className="w-full h-full object-cover" />
                  </div>
                  <div className="p-2 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-gray-700 line-clamp-2 mb-2">
                      {log.comment || <span className="text-gray-400 italic">コメントなし</span>}
                    </p>
                    <div className="flex justify-between items-end mt-auto pt-2 border-t border-gray-100">
                      <p className="text-[10px] font-bold text-emerald-600 truncate mr-2 flex items-center">
                        <svg className="w-3 h-3 mr-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                        {log.profiles?.nickname || "匿名ユーザー"}
                      </p>
                      <p className="text-[10px] text-gray-400 text-right whitespace-nowrap">
                        {formatDate(log.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
