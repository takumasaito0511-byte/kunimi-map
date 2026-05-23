"use client";

import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// デフォルトのアイコン画像がNext.jsでリンク切れになる問題の修正
const userIcon = L.icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const spotIcon = L.icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// 現在地にマップの中心を追従させるコンポーネント
function LocationMarker({ position }: { position: [number, number] | null }) {
  const map = useMap();
  
  useEffect(() => {
    if (position) {
      map.flyTo(position, map.getZoom(), { animate: true, duration: 1.5 });
    }
  }, [position, map]);

  return position === null ? null : (
    <Marker position={position} icon={userIcon}>
      <Popup>
        <div className="text-center font-bold">
          🚶 現在地<br/>
          <span className="text-xs font-normal text-gray-500">ここからスポットを目指そう！</span>
        </div>
      </Popup>
    </Marker>
  );
}

type Spot = {
  id: number;
  name: string;
  lat: number;
  lng: number;
};

type MapProps = {
  userLocation: { lat: number | null; lng: number | null };
  spots: Spot[];
};

export default function Map({ userLocation, spots }: MapProps) {
  const [mounted, setMounted] = useState(false);

  // マウント時のみレンダリング（SSR回避用の一時策、呼び出し側でもdynamic importする）
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return <div className="h-full w-full bg-gray-100 flex items-center justify-center text-gray-400">地図を読み込み中...</div>;

  // 初期位置（観月台文化センター）
  const defaultCenter: [number, number] = [37.87708, 140.5425];
  const centerPosition: [number, number] = userLocation.lat && userLocation.lng 
    ? [userLocation.lat, userLocation.lng] 
    : defaultCenter;

  // 現在地へ飛ぶ関数（子コンポーネントでフックを使うためのラッパー）
  function FlyToLocationButton() {
    const map = useMap();
    return (
      <button 
        onClick={() => {
          if (userLocation.lat && userLocation.lng) {
            map.flyTo([userLocation.lat, userLocation.lng], 16, { animate: true });
          } else {
            alert("位置情報が取得できていません。ブラウザの位置情報許可を確認してください。");
          }
        }}
        className="absolute bottom-4 right-4 z-[400] bg-white text-emerald-600 p-3 rounded-full shadow-lg border border-gray-200 hover:bg-gray-50 transition-colors"
        title="現在地に戻る"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
      </button>
    );
  }

  return (
    <div className="w-full h-full relative z-0">
      <MapContainer 
        center={centerPosition} 
        zoom={14} 
        scrollWheelZoom={true} 
        style={{ height: "100%", width: "100%", zIndex: 0 }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        <FlyToLocationButton />

        {/* 現在地のピン（追従機能つき） */}
        <LocationMarker position={userLocation.lat && userLocation.lng ? [userLocation.lat, userLocation.lng] : null} />

        {/* スポットのピンと50m圏内の円 */}
        {spots.map((spot) => (
          <div key={spot.id}>
            <Marker position={[spot.lat, spot.lng]} icon={spotIcon}>
              <Popup className="spot-popup">
                <div className="text-center w-48">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={spot.image} alt={spot.name} className="w-full h-24 object-cover rounded-md mb-2" />
                  <div className="font-bold text-emerald-800 text-sm mb-1">
                    📍 {spot.name}
                  </div>
                  <p className="text-xs text-gray-600 leading-tight mb-2">
                    {spot.description}
                  </p>
                  <a 
                    href={`/spots/${spot.id}`} 
                    className="inline-block w-full bg-emerald-600 !text-white text-xs font-bold py-1.5 rounded hover:bg-emerald-700 transition-colors"
                    style={{ color: 'white', textDecoration: 'none' }}
                  >
                    詳細とみんなの写真を見る
                  </a>
                </div>
              </Popup>
            </Marker>
            
            {/* 50m圏内のサークル */}
            <Circle 
              center={[spot.lat, spot.lng]} 
              radius={50} // 半径50メートル
              pathOptions={{ fillColor: '#10b981', color: '#059669', fillOpacity: 0.2, weight: 1 }}
            />
          </div>
        ))}
      </MapContainer>
    </div>
  );
}
