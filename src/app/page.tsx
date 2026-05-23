"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { spots } from "@/lib/spots";

// SSRを無効化してMapコンポーネントを非同期読み込みする
const MapComponent = dynamic(() => import("@/components/Map"), {
  ssr: false,
  loading: () => <div className="h-[calc(100vh-4rem)] bg-gray-100 flex items-center justify-center text-gray-400 animate-pulse">マップを読み込み中...</div>
});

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

export default function Home() {
  // GPS関連
  const [location, setLocation] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [guideMessage, setGuideMessage] = useState<string | null>(null);
  
  // 音声コントロール用ステート
  const [speechState, setSpeechState] = useState<'playing' | 'paused' | 'stopped'>('stopped');

  const announcedSpotIds = useRef<Set<number>>(new Set());
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const speakGuide = (text: string) => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "ja-JP";
      utterance.rate = 0.95;
      utterance.pitch = 1.2;
      
      utterance.onstart = () => setSpeechState('playing');
      utterance.onpause = () => setSpeechState('paused');
      utterance.onresume = () => setSpeechState('playing');
      utterance.onend = () => setSpeechState('stopped');
      utterance.onerror = () => setSpeechState('stopped');

      window.speechSynthesis.speak(utterance);
    }
  };

  const toggleSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    if (speechState === 'playing') {
      window.speechSynthesis.pause();
    } else if (speechState === 'paused') {
      window.speechSynthesis.resume();
    } else if (speechState === 'stopped' && guideMessage) {
      speakGuide(guideMessage);
    }
  };

  const stopSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeechState('stopped');
  };

  useEffect(() => {
    if ("geolocation" in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const currentLat = position.coords.latitude;
          const currentLng = position.coords.longitude;
          setLocation({ lat: currentLat, lng: currentLng });

          spots.forEach(spot => {
            if (!announcedSpotIds.current.has(spot.id)) {
              const distance = calculateDistance(currentLat, currentLng, spot.lat, spot.lng);
              
              if (distance <= 50) {
                announcedSpotIds.current.add(spot.id);
                setGuideMessage(spot.guideText);
                speakGuide(spot.guideText);
              }
            }
          });
        },
        (error) => {
          console.warn("位置情報の取得に失敗しました:", error.message);
        },
        { enableHighAccuracy: true, maximumAge: 0 }
      );

      return () => {
        navigator.geolocation.clearWatch(watchId);
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }
  }, []);

  return (
    <div className="bg-gray-50 text-gray-900 pb-16 relative flex flex-col h-screen overflow-hidden">
      
      {/* ヘッダー */}
      <header className="bg-emerald-600 text-white p-3 shadow-md sticky top-0 z-10 text-center">
        <h1 className="text-lg font-bold tracking-wider">国見町冒険図鑑</h1>
      </header>

      {/* 音声ガイドアラート */}
      {guideMessage && (
        <div className="fixed top-16 left-4 right-4 z-50 bg-emerald-700/95 text-white p-4 rounded-xl shadow-2xl border-2 border-emerald-400">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center">
              <svg className={`w-6 h-6 mr-2 flex-shrink-0 text-yellow-300 ${speechState === 'playing' ? 'animate-pulse' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
              </svg>
              <p className="font-bold text-sm text-yellow-100">【自動音声案内】</p>
            </div>
            <button onClick={() => { stopSpeech(); setGuideMessage(null); }} className="text-emerald-200 hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          
          <p className="text-base leading-relaxed mb-4">{guideMessage}</p>
          
          <div className="flex gap-2 justify-end border-t border-emerald-500/50 pt-3">
            <button 
              onClick={toggleSpeech} 
              className="flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-bold transition-colors"
            >
              {speechState === 'playing' ? (
                <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
              ) : (
                <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
              )}
              {speechState === 'playing' ? '一時停止' : '再生'}
            </button>
            <button 
              onClick={stopSpeech} 
              disabled={speechState === 'stopped'}
              className="flex items-center px-4 py-2 bg-emerald-800/60 hover:bg-emerald-800 rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" /></svg>
              停止
            </button>
          </div>
        </div>
      )}

      {/* 全画面マップ表示 */}
      <div className="w-full flex-1 relative shadow-inner">
        <MapComponent userLocation={location} spots={spots} />
      </div>
    </div>
  );
}
