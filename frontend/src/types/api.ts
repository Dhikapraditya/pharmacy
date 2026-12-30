export type UserRole = 'admin' | 'pharmacist' | 'warehouse' | 'cashier' | 'customer';

export type DrugClass =
  | 'free'
  | 'limited_free'
  | 'prescription'
  | 'narcotic_psychotropic'
  | 'non_drug';

export type PaymentMethod = 'cash' | 'transfer' | 'card' | 'qris' | 'other';

export type StockStatus = 'OK' | 'LOW' | 'OVER' | 'EXPIRING' | 'EXPIRED' | 'OUT';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export interface User {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Category {
  id: number;
  name: string;
  description?: string | null;
}

export interface Brand {
  id: number;
  name: string;
}

export interface Unit {
  id: number;
  code: string;
  name: string;
}

export interface Warehouse {
  id: number;
  code: string;
  name: string;
  address?: string | null;
  is_active: boolean;
}

export interface ItemUnit {
  id: number;
  unit_id: number;
  unit_code: string;
  unit_name: string;
  qty_in_base: number;
  barcode: string | null;
  sell_price: number;
  is_default_sale: boolean;
}

export interface Item {
  id: number;
  code: string;
  name: string;
  generic_name: string | null;
  description: string | null;
  image_url: string | null;
  category_id: number;
  category_name: string;
  brand_id: number | null;
  brand_name: string | null;
  base_unit_id: number;
  base_unit_code: string;
  base_unit_name: string;
  drug_class: DrugClass;
  buy_price?: number;
  min_stock?: number;
  max_stock?: number;
  is_active: boolean;
  total_qty?: number;
  sellable_qty?: number;
  reserved_qty?: number;
  available_qty: number;
  expired_qty?: number;
  in_stock: boolean;
  stock_status?: StockStatus;
  units: ItemUnit[];
}

export interface BarcodeLookupResult {
  item: {
    id: number;
    code: string;
    name: string;
    generic_name: string | null;
    drug_class: DrugClass;
    base_unit_code: string;
    base_unit_name: string;
    category_name?: string;
    is_active: boolean;
  };
  item_unit: {
    id: number;
    unit_id: number;
    unit_code: string;
    unit_name: string;
    qty_in_base: number;
    barcode: string;
    sell_price: number;
    is_default_sale: boolean;
  };
  available_qty: number;
  sellable_qty?: number;
  reserved_qty?: number;
  warehouse_id?: number | null;
}

export interface CustomerGroup {
  id: number;
  name: string;
}

export interface Customer {
  id: number;
  user_id?: number | null;
  code: string;
  name: string;
  customer_group_id: number | null;
  customer_group_name?: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  credit_limit: number;
  is_active: boolean;
}

export interface Promotion {
  id: number;
  code: string;
  name: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_purchase: number;
  max_discount: number | null;
  starts_at: string;
  ends_at: string;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
}

export interface PromotionValidationResult {
  valid: boolean;
  promotion: {
    id: number;
    code: string;
    name: string;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    min_purchase: number;
    max_discount: number | null;
  };
  subtotal: number;
  discount_amount: number;
}

export interface DashboardKpis {
  sales_today: { transactions: number; revenue: number };
  sales_month: { transactions: number; revenue: number };
  pending_online_orders: number;
  low_stock_items: number;
  expiry_alert_days: number;
  expired_batches: number;
  expiring_soon_batches: number;
  receivables: { unpaid_invoices: number; total_balance: number };
}

export interface SaleSummary {
  id: number;
  sale_no: string;
  channel: 'pos' | 'online' | 'sales_order';
  status: string;
  warehouse_id: number;
  warehouse_name?: string;
  customer_id: number | null;
  customer_name?: string | null;
  subtotal: number;
  discount_total: number;
  tax_rate: number;
  tax_amount: number;
  grand_total: number;
  prescription_status?: string;
  prescription_no?: string | null;
  doctor_name?: string | null;
  due_date?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface ReceiptData {
  sale_id?: number;
  id?: number;
  sale_no: string;
  channel?: string;
  status?: string;
  created_at?: string;
  warehouse_name?: string;
  cashier_name?: string;
  customer_name?: string | null;
  prescription_no?: string | null;
  doctor_name?: string | null;
  subtotal: number;
  discount_total: number;
  tax_rate: number;
  tax_amount: number;
  grand_total: number;
  change?: number;
  items?: Array<{
    item_name: string;
    unit_name: string;
    qty: number;
    qty_base?: number;
    unit_price: number;
    line_total: number;
  }>;
  payments?: Array<{
    method: PaymentMethod;
    amount: number;
    reference_no?: string | null;
    status?: string;
    paid_at?: string;
  }>;
  allocated_batches?: Array<{
    item_unit_id?: number;
    batch_id?: number;
    batch_no: string;
    expiry_date: string | null;
    qty_base: number;
  }>;
}
