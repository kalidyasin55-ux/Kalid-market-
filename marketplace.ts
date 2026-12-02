export type UserRole = 'user' | 'seller' | 'moderator' | 'admin' | 'super_admin';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  username?: string;
  avatar_url?: string;
  role: UserRole;
  permissions: string[];
  is_verified: boolean;
  is_suspended: boolean;
  preferred_language: 'en' | 'am';
  created_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  available_balance: number;
  escrow_balance: number;
  currency: string;
}

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  user_id: string;
  type: 'deposit' | 'withdrawal' | 'escrow_lock' | 'escrow_release' | 'escrow_refund' | 'fee';
  amount: number;
  status: 'pending' | 'approved' | 'completed' | 'rejected' | 'cancelled';
  payment_method?: string;
  reference_code?: string;
  admin_notes?: string;
  created_at: string;
}

export interface Listing {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  platform: 'TikTok' | 'Instagram' | 'YouTube' | 'Telegram' | 'Facebook' | 'X' | 'Snapchat' | 'Other';
  category: string;
  account_handle?: string;
  followers_count: number;
  engagement_rate: number;
  monetized: boolean;
  price: number;
  currency: string;
  status: 'draft' | 'pending_review' | 'active' | 'sold' | 'suspended';
  created_at: string;
  profiles?: Partial<Profile>;
}

export interface Order {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  platform_fee: number;
  status: 'pending_payment' | 'escrow_held' | 'credentials_delivered' | 'completed' | 'disputed' | 'refunded' | 'cancelled';
  delivery_notes?: string;
  created_at: string;
  listings?: Partial<Listing>;
}

export interface Conversation {
  id: string;
  listing_id?: string;
  order_id?: string;
  buyer_id: string;
  seller_id: string;
  admin_intervened: boolean;
  status: 'open' | 'flagged' | 'closed';
  last_message_at: string;
  listings?: Partial<Listing>;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: 'user' | 'admin' | 'system';
  content: string;
  is_admin_intervention: boolean;
  created_at: string;
}

export interface Dispute {
  id: string;
  order_id: string;
  conversation_id?: string;
  opened_by: string;
  reason: string;
  status: 'open' | 'investigating' | 'resolved_buyer' | 'resolved_seller' | 'closed';
  ai_summary?: string;
  resolution_notes?: string;
  created_at: string;
}
