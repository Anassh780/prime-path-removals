import { getSupabaseServerClient } from "@/lib/supabase/server";

export const ORDER_STATUSES = [
  "new",
  "reviewing",
  "quoted",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ENQUIRY_STATUSES = [
  "new",
  "in_review",
  "replied",
  "archived",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    variant: "royal" | "navy" | "accent" | "neutral" | "outline";
  }
> = {
  new: { label: "New", variant: "royal" },
  reviewing: { label: "Reviewing", variant: "navy" },
  quoted: { label: "Quoted", variant: "navy" },
  confirmed: { label: "Confirmed", variant: "accent" },
  in_progress: { label: "In progress", variant: "accent" },
  completed: { label: "Completed", variant: "neutral" },
  cancelled: { label: "Cancelled", variant: "outline" },
};

export const ENQUIRY_STATUS_META: Record<
  EnquiryStatus,
  {
    label: string;
    variant: "royal" | "navy" | "accent" | "neutral";
  }
> = {
  new: { label: "New", variant: "royal" },
  in_review: { label: "In review", variant: "navy" },
  replied: { label: "Replied", variant: "accent" },
  archived: { label: "Archived", variant: "neutral" },
};

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  "studio-flat": "Studio / 1-bed flat",
  "house-1-2": "1–2 bedroom house",
  "house-3-4": "3–4 bedroom house",
  "house-5-plus": "5+ bedroom house",
  "office-commercial": "Office / commercial",
  "warehouse-industrial": "Warehouse / industrial",
  other: "Other property",
};

export interface QuoteOrder {
  id: string;
  reference: string;
  status: string;
  kind?: string;
  full_name: string;
  email: string;
  phone: string;
  moving_from: string;
  moving_to: string;
  moving_date: string;
  property_type: string;
  services: string[];
  additional_info: string | null;
  referral_source: string | null;
  admin_notes?: string | null;
  quoted_price?: string | null;
  assigned_crew?: string | null;
  updated_at?: string | null;
  created_at: string;
}

export interface ContactEnquiry {
  id: string;
  reference: string;
  status: string;
  kind?: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  source: string | null;
  admin_notes?: string | null;
  updated_at?: string | null;
  created_at: string;
}

export interface AdminDashboardData {
  configured: boolean;
  orders: QuoteOrder[];
  enquiries: ContactEnquiry[];
  error?: string;
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardData> {
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    return {
      configured: false,
      orders: [],
      enquiries: [],
    };
  }

  const [ordersResult, enquiriesResult] = await Promise.all([
    supabase
      .from("quote_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250),
    supabase
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250),
  ]);

  if (ordersResult.error || enquiriesResult.error) {
    const message =
      ordersResult.error?.message ||
      enquiriesResult.error?.message ||
      "Unable to load records from Supabase.";

    return {
      configured: true,
      orders: (ordersResult.data as QuoteOrder[] | null) ?? [],
      enquiries: (enquiriesResult.data as ContactEnquiry[] | null) ?? [],
      error: message,
    };
  }

  return {
    configured: true,
    orders: (ordersResult.data as QuoteOrder[]) ?? [],
    enquiries: (enquiriesResult.data as ContactEnquiry[]) ?? [],
  };
}

export interface OrderUpdatePatch {
  status?: OrderStatus;
  admin_notes?: string | null;
  quoted_price?: string | null;
  assigned_crew?: string | null;
}

export async function updateQuoteOrder(
  id: string,
  patch: OrderUpdatePatch,
): Promise<
  | { ok: true; order: QuoteOrder; schemaWarning?: string }
  | { ok: false; status: number; error: string }
> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase is not configured." };
  }

  const extendedPayload: Record<string, unknown> = {
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.admin_notes !== undefined
      ? { admin_notes: patch.admin_notes }
      : {}),
    ...(patch.quoted_price !== undefined
      ? { quoted_price: patch.quoted_price }
      : {}),
    ...(patch.assigned_crew !== undefined
      ? { assigned_crew: patch.assigned_crew }
      : {}),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("quote_requests")
    .update(extendedPayload)
    .eq("id", id)
    .select("*")
    .single();

  if (!error && data) {
    return { ok: true, order: data as QuoteOrder };
  }

  // Fallback: if optional admin columns haven't been migrated yet, update status alone
  if (
    error &&
    patch.status !== undefined &&
    (error.message.includes("column") || error.code === "42703" || error.code === "PGRST204")
  ) {
    const fallback = await supabase
      .from("quote_requests")
      .update({ status: patch.status })
      .eq("id", id)
      .select("*")
      .single();

    if (!fallback.error && fallback.data) {
      return {
        ok: true,
        order: fallback.data as QuoteOrder,
        schemaWarning:
          "Status saved. Run docs/supabase-admin-migration.sql in Supabase to enable admin notes, quoted price and crew assignment.",
      };
    }
  }

  return {
    ok: false,
    status: 502,
    error: error?.message ?? "Failed to update order.",
  };
}

export async function deleteQuoteOrder(
  id: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase is not configured." };
  }

  const { error } = await supabase.from("quote_requests").delete().eq("id", id);
  if (error) {
    return { ok: false, status: 502, error: error.message };
  }
  return { ok: true };
}

export interface EnquiryUpdatePatch {
  status?: EnquiryStatus;
  admin_notes?: string | null;
}

export async function updateContactEnquiry(
  id: string,
  patch: EnquiryUpdatePatch,
): Promise<
  | { ok: true; enquiry: ContactEnquiry; schemaWarning?: string }
  | { ok: false; status: number; error: string }
> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase is not configured." };
  }

  const extendedPayload: Record<string, unknown> = {
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.admin_notes !== undefined
      ? { admin_notes: patch.admin_notes }
      : {}),
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("contact_messages")
    .update(extendedPayload)
    .eq("id", id)
    .select("*")
    .single();

  if (!error && data) {
    return { ok: true, enquiry: data as ContactEnquiry };
  }

  if (
    error &&
    patch.status !== undefined &&
    (error.message.includes("column") || error.code === "42703" || error.code === "PGRST204")
  ) {
    const fallback = await supabase
      .from("contact_messages")
      .update({ status: patch.status })
      .eq("id", id)
      .select("*")
      .single();

    if (!fallback.error && fallback.data) {
      return {
        ok: true,
        enquiry: fallback.data as ContactEnquiry,
        schemaWarning:
          "Status saved. Run docs/supabase-admin-migration.sql in Supabase to enable admin notes.",
      };
    }
  }

  return {
    ok: false,
    status: 502,
    error: error?.message ?? "Failed to update enquiry.",
  };
}

export async function deleteContactEnquiry(
  id: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, status: 503, error: "Supabase is not configured." };
  }

  const { error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", id);
  if (error) {
    return { ok: false, status: 502, error: error.message };
  }
  return { ok: true };
}
