"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { spots } from "@/lib/spots";

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const toRadians = (deg: number) => (deg * Math.PI) / 180; 
  
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c;
}

export default function SpotsPage() {
  const router = useRouter();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [session, setSession] = useState<any>(null); 
  const [location, setLocation] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  
  // アップロード関連
  const [uploading, setUploading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<{ file: File; spotId: number; previewUrl: string } | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [comment, setComment] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if ("geolocation" in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          setLocation({ 
            lat: position.coords.latitude, 
            lng: position.coords.longitude 
          });
        },
        (error) => console.warn("位置情報の取得に失敗しました:", error.message),
        { enableHighAccuracy: true, maximumAge: 0 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, spotId: number) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    if (selectedPhoto) {
      URL.revokeObjectURL(selectedPhoto.previewUrl);
    }

    const previewUrl = URL.createObjectURL(file);
    setSelectedPhoto({ file, spotId, previewUrl });
    setIsPublic(false);
    setComment(""); 
  };

  const handleRetake = () => {
    if (!selectedPhoto) return;
    const spotId = selectedPhoto.spotId;
    
    URL.revokeObjectURL(selectedPhoto.previewUrl);
    setSelectedPhoto(null);

    setTimeout(() => {
      document.getElementById(`camera-${spotId}`)?.click();
    }, 100);
  };

  const confirmUpload = async () => {
    if (!selectedPhoto || !session) return;
    
    try {
      setUploading(true);
      const { file, spotId } = selectedPhoto;
      
      const fileExt = file.name.split('.').pop();
      const fileName = `${session.user.id}-${spotId}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('photos').getPublicUrl(filePath);

      const { error: dbError } = await supabase
        .from('photo_logs')
        .insert({
          user_id: session.user.id,
          spot_id: spotId,
          image_url: publicUrl, 
          file_path: filePath,
          is_public: isPublic,
          comment: comment 
        });

      if (dbError) throw dbError;

      alert("攻略おめでとうございます！マイページに写真が保存されました。");
      
      URL.revokeObjectURL(selectedPhoto.previewUrl);
      setSelectedPhoto(null);
      
    } catch (error: any) {
      console.error(error);
      alert("エラーが発生しました: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  const cancelUpload = () => {
    if (selectedPhoto) {
      URL.revokeObjectURL(selectedPhoto.previewUrl);
      setSelectedPhoto(null);
    }
  };

  return (
    <div className="bg-gray-50 text-gray-900 pb-20 relative min-h-screen">
      <header className="bg-emerald-600 text-white p-4 shadow-md sticky top-0 z-10 text-center">
        <h1 className="text-xl font-bold tracking-wider">観光スポット一覧</h1>
      </header>

      {/* プレビュー・アップロードモーダル */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 bg-emerald-600 text-white font-bold text-center flex justify-between items-center">
              <span>投稿の確認</span>
              <button onClick={handleRetake} className="text-xs bg-white text-emerald-700 px-3 py-1.5 rounded-full font-bold hover:bg-emerald-50 transition-colors flex items-center">
                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                撮り直す
              </button>
            </div>
            
            <div className="overflow-y-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={selectedPhoto.previewUrl} alt="Preview" className="w-full h-64 object-cover" />
              
              <div className="p-5 space-y-4">
                <div className="bg-orange-50 border border-orange-200 text-orange-800 p-3 rounded-lg text-sm flex items-start">
                  <svg className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  <p><strong>個人情報の取扱いにご注意ください！</strong><br/>他の人の顔や車のナンバーなど、個人情報が特定できるものが写っていないか確認してください。</p>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">思い出のコメント（任意）</label>
                  <textarea 
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="この場所の感想や思い出を残そう！"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all resize-none"
                    rows={3}
                  />
                </div>

                <label className="flex items-center cursor-pointer p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="relative">
                    <input type="checkbox" className="sr-only" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                    <div className={`block w-14 h-8 rounded-full transition-colors ${isPublic ? 'bg-emerald-500' : 'bg-gray-300'}`}></div>
                    <div className={`dot absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform ${isPublic ? 'transform translate-x-6' : ''}`}></div>
                  </div>
                  <div className="ml-3">
                    <span className="block text-sm font-bold text-gray-800">{isPublic ? '全体に公開する' : '非公開（自分だけ）'}</span>
                    <span className="block text-xs text-gray-500">{isPublic ? '他のユーザーからも見えるようになります' : 'マイページでのみ確認できます'}</span>
                  </div>
                </label>

                <div className="flex gap-3 pt-2">
                  <button onClick={cancelUpload} disabled={uploading} className="flex-1 py-3 bg-gray-200 text-gray-700 font-bold rounded-lg hover:bg-gray-300 transition-colors">
                    キャンセル
                  </button>
                  <button onClick={confirmUpload} disabled={uploading} className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-lg hover:bg-emerald-700 transition-colors flex justify-center items-center">
                    {uploading ? <span className="animate-pulse">送信中...</span> : '安全に投稿する'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="px-4 py-6 max-w-md mx-auto w-full flex-1">
        <div className="space-y-6">
          {spots.map((spot) => {
            let distance = Infinity;
            let distanceStr = "";
            if (location.lat && location.lng) {
              distance = calculateDistance(location.lat, location.lng, spot.lat, spot.lng);
              const distRound = Math.round(distance);
              distanceStr = distRound >= 1000 ? `${(distRound / 1000).toFixed(1)}km` : `${distRound}m`;
            }

            const isWithinRange = distance <= 50;

            return (
              <div key={spot.id} className={`bg-white rounded-2xl shadow-sm overflow-hidden border-2 transition-colors ${isWithinRange ? 'border-yellow-400 shadow-yellow-100' : 'border-gray-100'}`}>
                <div className="h-48 bg-gray-200 relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={spot.image} alt={spot.name} className="w-full h-full object-cover" />
                  {distanceStr && (
                    <div className="absolute top-3 right-3 bg-black/70 text-white text-sm font-bold px-3 py-1.5 rounded-lg backdrop-blur-sm shadow-md">
                      📍 距離: {distanceStr}
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-gray-800 text-xl mb-2">{spot.name}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed mb-4">{spot.description}</p>
                  
                  {/* 詳細ページへのリンク */}
                  <a 
                    href={`/spots/${spot.id}`} 
                    className="block w-full text-center bg-emerald-50 text-emerald-700 font-bold py-2 rounded-lg mb-4 hover:bg-emerald-100 transition-colors border border-emerald-200"
                  >
                    スポット詳細とみんなの写真を見る
                  </a>
                  
                  {isWithinRange ? (
                    <div className="mt-2">
                      <input 
                        type="file" 
                        accept="image/*" 
                        capture="environment" 
                        id={`camera-${spot.id}`} 
                        className="hidden" 
                        onChange={(e) => {
                          handleFileSelect(e, spot.id);
                          e.target.value = '';
                        }} 
                      />
                      <label 
                        onClick={(e) => {
                          if (!session) {
                            e.preventDefault();
                            alert("写真を撮って記録するにはログインが必要です。マイページへ移動します。");
                            router.push("/mypage");
                          }
                        }}
                        htmlFor={`camera-${spot.id}`} 
                        className="flex items-center justify-center w-full py-4 rounded-xl font-bold cursor-pointer transition-colors bg-yellow-400 text-yellow-900 hover:bg-yellow-500 shadow-md text-lg"
                      >
                        <svg className="w-6 h-6 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                        写真を撮って攻略する！
                      </label>
                    </div>
                  ) : (
                    <div className="mt-2 bg-gray-100 text-gray-500 text-center py-4 rounded-xl text-sm flex items-center justify-center font-bold">
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                      近づくとカメラが起動できます
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
