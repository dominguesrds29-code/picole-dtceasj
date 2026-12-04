export interface User {
  id: number;
  name: string;
  phone?: string;
  pin?: string;
  active: boolean;
  created_at?: string;
}

export type PaymentMethod = 'pix_imediato' | 'fiado';
export type PaymentStatus = 'pendente' | 'pago';

export interface Consumption {
  id: number;
  user_id: number;
  user_name?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  paid_at?: string | null;
  created_at: string;
}

export interface Settings {
  item_price: number;
  pix_key: string;
  pix_name: string;
  pix_city: string;
  admin_pin: string;
}

export interface UserSummary {
  user: User;
  total_quantity: number;
  pending_quantity: number;
  pending_total: number;
  paid_quantity: number;
  paid_total: number;
  last_consumption?: string;
}

export interface MetricsSummary {
  totalPopsicles: number;
  totalPendingAmount: number;
  totalPaidAmount: number;
  pendingPopsicles: number;
  activeUsersCount: number;
}

export interface StockEntry {
  id: number;
  quantity: number;
  note?: string | null;
  created_at: string;
}

export interface StockSummary {
  currentStock: number;
  totalAdded: number;
  totalConsumed: number;
  entries: StockEntry[];
}
