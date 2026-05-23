import { createClient } from '@supabase/supabase-js';

// 環境変数からSupabaseのURLと匿名キー（Anon Key）を取得
// ※プロジェクト作成後に .env.local に実際の値を設定してください
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Supabaseクライアントの作成
// なぜ必要？: アプリ全体からSupabaseのデータベースや認証機能にアクセスするための「窓口」となるため。
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
