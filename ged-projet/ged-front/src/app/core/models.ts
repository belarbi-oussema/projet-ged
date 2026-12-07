export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active?: boolean;
  created_at?: string | null;
  documents_count?: number;
}
export interface Category { id: string; name: string; documents_count?: number; }
export interface Doc {
  id: string;
  title: string;
  description?: string | null;
  original_name: string;
  mime?: string | null;
  size: number;
  status: 'active' | 'archived';
  starred: boolean;
  ai_summary?: string | null;
  ai_tags?: string[] | null;
  ai_mode?: string | null;
  version_number?: number;
  expires_at?: string | null;
  can_download?: boolean;
  can_manage?: boolean;
  created_at: string;
  category?: Category | null;
  user?: { id?: string; name: string } | null;
}
export interface DocumentVersion {
  id: string;
  version_number: number;
  original_name: string;
  mime?: string | null;
  size: number;
  ai_summary?: string | null;
  created_at: string;
  creator?: { name: string } | null;
}
export interface DocumentShare {
  id: string;
  permission: 'view' | 'view_download';
  created_at: string;
  user: User;
}
export interface UserNotification {
  id: string;
  type: string;
  message: string;
  read_at?: string | null;
  created_at: string;
  document?: Pick<Doc, 'id' | 'title'> | null;
}
export interface PaginatorInfo { total: number; currentPage: number; lastPage: number; perPage: number; }
export interface CountItem { label: string; value: number; }
export interface Stats {
  total: number; active: number; archived: number; categories: number; total_size: number;
  starred: number; ai_analyzed: number; by_category: CountItem[]; by_month: CountItem[];
}
export interface AiAnswer { answer: string; mode: string; sources: Doc[]; }
export interface AdminOverview {
  users_count: number; admins_count: number; documents_count: number; storage_bytes: number;
  ai_analyzed: number; ai_claude: number;
  by_category: CountItem[]; by_user: CountItem[]; by_month: CountItem[];
}
export interface ActivityItem {
  id: string; action: string; label?: string | null; created_at: string; user?: { name: string } | null;
}
