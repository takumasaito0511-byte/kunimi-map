"use client";

import { useEffect, useState } from "react";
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
  comment: string | null; // 追加: コメント
  created_at: string;
  signedUrl?: string;
};

export default function MyPage() {
  // 認証関連
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [session, setSession] = useState<any>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [logs, setLogs] = useState<PhotoLog[]>([]);
  const [loading, setLoading] = useState(true);

  // コメント編集用のステート
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState("");

  // プロフィール設定用のステート
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // セッション監視
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 初回データ取得
  useEffect(() => {
    const fetchLogs = async () => {
      if (!session) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('photo_logs')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      // プロフィール情報の取得
      const { data: profileData } = await supabase
        .from('profiles')
        .select('nickname')
        .eq('id', session.user.id)
        .single();
        
      if (profileData) {
        setNickname(profileData.nickname || "");
      }
      setEmail(session.user.email || "");

      if (error) {
        console.error("ログの取得に失敗しました", error);
        setLoading(false);
        return;
      }

      const logsWithUrls = await Promise.all(
        (data || []).map(async (log: PhotoLog) => {
          if (log.file_path) {
            const { data: signedData, error: signedError } = await supabase.storage
              .from('photos')
              .createSignedUrl(log.file_path, 60);
              
            if (!signedError && signedData) {
              return { ...log, signedUrl: signedData.signedUrl };
            }
          }
          return { ...log, signedUrl: log.image_url };
        })
      );

      setLogs(logsWithUrls);
      setLoading(false);
    };

    fetchLogs();
  }, [session]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const { error } = await supabase.auth.signUp({ email: loginEmail, password: loginPassword });
    if (error) setAuthError(error.message);
    else alert("確認メールを送信しました。");
    setAuthLoading(false);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password: loginPassword });
    if (error) setAuthError(`ログイン失敗: ${error.message}`);
    setAuthLoading(false);
  };

  const handleSignOut = async () => {
    if (window.confirm("本当にログアウトしますか？")) {
      await supabase.auth.signOut();
    }
  };

  // 公開/非公開の切り替え
  const toggleVisibility = async (logId: string, currentStatus: boolean) => {
    try {
      setLogs(prev => prev.map(log => 
        log.id === logId ? { ...log, is_public: !currentStatus } : log
      ));

      const { error } = await supabase
        .from('photo_logs')
        .update({ is_public: !currentStatus })
        .eq('id', logId);

      if (error) throw error;
    } catch (err) {
      console.error("更新エラー:", err);
      alert("設定の変更に失敗しました。");
      setLogs(prev => prev.map(log => 
        log.id === logId ? { ...log, is_public: currentStatus } : log
      ));
    }
  };

  // 写真の完全削除
  const handleDelete = async (log: PhotoLog) => {
    const confirmed = window.confirm("本当にこの写真を削除しますか？\n（※この操作は取り消せません）");
    if (!confirmed) return;

    try {
      // 1. Storageから画像を削除
      if (log.file_path) {
        const { error: storageError } = await supabase.storage
          .from('photos')
          .remove([log.file_path]);
        if (storageError) throw storageError;
      }

      // 2. Databaseからログを削除
      const { error: dbError } = await supabase
        .from('photo_logs')
        .delete()
        .eq('id', log.id);

      if (dbError) throw dbError;

      // 画面上から削除
      setLogs(prev => prev.filter(l => l.id !== log.id));
      alert("写真を削除しました。");
      
    } catch (err: any) {
      console.error("削除エラー:", err);
      alert("削除に失敗しました: " + err.message);
    }
  };

  // コメントの編集開始
  const startEditing = (log: PhotoLog) => {
    setEditingCommentId(log.id);
    setEditCommentText(log.comment || "");
  };

  // コメントの保存
  const saveComment = async (logId: string) => {
    try {
      // 画面を先に更新
      setLogs(prev => prev.map(log => 
        log.id === logId ? { ...log, comment: editCommentText } : log
      ));
      setEditingCommentId(null);

      // DBを更新
      const { error } = await supabase
        .from('photo_logs')
        .update({ comment: editCommentText })
        .eq('id', logId);

      if (error) throw error;
    } catch (err: any) {
      console.error("コメント更新エラー:", err);
      alert("コメントの保存に失敗しました: " + err.message);
    }
  };

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 攻略`;
  };

  // プロフィールの保存
  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // パスワードやメールの更新
      const authUpdates: any = {};
      if (email !== session.user.email) authUpdates.email = email;
      if (password) authUpdates.password = password;
      
      if (Object.keys(authUpdates).length > 0) {
        const { error: authError } = await supabase.auth.updateUser(authUpdates);
        if (authError) {
          if (authError.message.includes('different from the old password')) {
            throw new Error("新しいパスワードは、現在のパスワードと異なるものを入力してください。");
          }
          throw authError;
        }
      }

      // ニックネームの更新（profilesテーブルへの保存）
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({ id: session.user.id, nickname: nickname });
      
      if (profileError) throw profileError;

      alert("プロフィール設定を更新しました！\n※メールアドレスを変更した場合は、新しいアドレス宛に確認メールが送信されます。");
      setPassword(""); // セキュリティのためパスワード欄はクリア
    } catch (err: any) {
      console.error("プロフィール更新エラー:", err);
      alert("更新エラー: " + err.message);
    }
    setSavingProfile(false);
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 pb-20">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 w-full max-w-sm">
          <h1 className="text-2xl font-bold text-emerald-600 mb-2 text-center tracking-wider">マイページ</h1>
          <p className="text-sm text-gray-500 text-center mb-6">ログインして記録を確認しよう</p>
          
          <form className="space-y-5">
            {authError && (
              <div className="bg-red-50 text-red-500 text-sm p-3 rounded-lg border border-red-100">
                {authError}
              </div>
            )}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">メールアドレス</label>
              <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-black" placeholder="hello@example.com"/>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">パスワード</label>
              <input type="password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all text-black" placeholder="••••••••"/>
            </div>
            <div className="flex flex-col gap-3 pt-2">
              <button onClick={handleSignIn} disabled={authLoading} className="w-full bg-emerald-600 text-white font-bold py-3 rounded-lg shadow-sm hover:bg-emerald-700 transition-colors disabled:opacity-50">
                {authLoading ? "処理中..." : "ログイン"}
              </button>
              <button onClick={handleSignUp} disabled={authLoading} className="w-full bg-white text-emerald-600 font-bold py-3 rounded-lg border-2 border-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-50">
                新規登録
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-20 relative">
      <header className="bg-emerald-600 text-white p-4 shadow-md sticky top-0 z-10 text-center">
        <h1 className="text-xl font-bold tracking-wider">マイページ</h1>
      </header>

      <main className="px-4 mt-6 max-w-md mx-auto">
        
        {/* プロフィール設定セクション */}
        <section className="mb-10 bg-white rounded-2xl shadow-sm border border-emerald-100 p-5">
          <h2 className="text-lg font-bold text-gray-800 mb-4 border-b border-emerald-100 pb-2 flex items-center">
            <svg className="w-5 h-5 mr-2 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            アカウント設定
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">ニックネーム（公開写真に表示されます）</label>
              <input type="text" value={nickname} onChange={e => setNickname(e.target.value)} placeholder="例：くにみ探検隊" className="w-full border border-gray-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">メールアドレス</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border border-gray-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">新しいパスワード（変更する場合のみ）</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="未入力なら変更されません" className="w-full border border-gray-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
            </div>
            <button 
              onClick={saveProfile} 
              disabled={savingProfile}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-lg text-sm transition-colors disabled:opacity-50 mt-2"
            >
              {savingProfile ? '保存中...' : '設定を保存する'}
            </button>
          </div>
        </section>

        <h2 className="text-2xl font-bold text-gray-800 mb-6 border-b-2 border-emerald-500 inline-block pb-1">
          攻略履歴（フォトラリー）
        </h2>

        {loading ? (
          <div className="flex justify-center mt-10">
            <p className="text-gray-500 animate-pulse">読み込み中...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-8 text-center border border-gray-100">
            <p className="text-gray-500 mb-2 font-medium">まだ攻略したスポットがありません。</p>
            <p className="text-sm text-gray-400">マップに戻ってスポットに近づき、<br/>写真を撮ってコレクションしましょう！</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {logs.map((log) => {
              const spot = spots.find(s => s.id === log.spot_id);
              const isEditing = editingCommentId === log.id;
              
              return (
                <div key={log.id} className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100 relative flex flex-col">
                  
                  {/* アクションボタン群（ステータス、削除） */}
                  <div className="absolute top-3 right-3 z-10 flex gap-2">
                    <button 
                      onClick={() => toggleVisibility(log.id, log.is_public)}
                      className={`px-3 py-1 text-xs font-bold rounded-full shadow-md backdrop-blur-sm transition-colors border ${
                        log.is_public 
                        ? 'bg-emerald-500/90 text-white border-emerald-400' 
                        : 'bg-gray-800/80 text-gray-200 border-gray-600'
                      }`}
                    >
                      {log.is_public ? '🌐 全体公開中' : '🔒 非公開'}
                    </button>
                    <button 
                      onClick={() => handleDelete(log)}
                      className="w-7 h-7 flex items-center justify-center bg-red-500/90 text-white rounded-full shadow-md hover:bg-red-600 transition-colors"
                      title="写真を削除する"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>

                  {/* 写真 */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={log.signedUrl} alt="攻略写真" className="w-full h-56 object-cover bg-gray-200" />
                  
                  <div className="p-4 bg-emerald-50/50 flex-1 flex flex-col">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-emerald-800 text-lg mb-1">
                          {spot ? spot.name : "不明なスポット"}
                        </h3>
                        <p className="text-xs font-medium text-emerald-600 flex items-center">
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                          {formatDate(log.created_at)}
                        </p>
                      </div>
                    </div>

                    {/* コメント領域 */}
                    <div className="bg-white rounded-xl p-3 border border-emerald-100/50 flex-1">
                      {isEditing ? (
                        <div className="flex flex-col gap-2">
                          <textarea 
                            value={editCommentText}
                            onChange={(e) => setEditCommentText(e.target.value)}
                            className="w-full text-sm p-2 border border-emerald-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                            rows={3}
                            placeholder="コメントを入力..."
                          />
                          <div className="flex gap-2 justify-end">
                            <button onClick={() => setEditingCommentId(null)} className="text-xs px-3 py-1.5 text-gray-500 hover:bg-gray-100 rounded transition-colors">
                              キャンセル
                            </button>
                            <button onClick={() => saveComment(log.id)} className="text-xs px-3 py-1.5 bg-emerald-600 text-white font-bold rounded hover:bg-emerald-700 transition-colors">
                              保存する
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="group relative pr-8 min-h-[3rem]">
                          <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
                            {log.comment || <span className="text-gray-400 italic">コメントはありません</span>}
                          </p>
                          <button 
                            onClick={() => startEditing(log)}
                            className="absolute top-0 right-0 text-gray-300 hover:text-emerald-500 transition-colors p-1 rounded"
                            title="コメントを編集"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ログアウトボタン（最下部） */}
        <div className="mt-12 pt-6 border-t border-gray-200 flex justify-center pb-8">
          <button 
            onClick={handleSignOut} 
            className="text-sm bg-gray-200 text-gray-700 font-bold px-6 py-2.5 rounded-full hover:bg-red-50 hover:text-red-600 transition-colors"
          >
            ログアウト
          </button>
        </div>
      </main>
    </div>
  );
}
