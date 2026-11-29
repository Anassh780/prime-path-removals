"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Database,
  Download,
  ExternalLink,
  Inbox,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Truck,
} from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/logo";
import { EnquiryDetailDialog } from "@/components/admin/enquiry-detail-dialog";
import { OrderDetailDialog } from "@/components/admin/order-detail-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ENQUIRY_STATUS_META,
  ENQUIRY_STATUSES,
  ORDER_STATUS_META,
  ORDER_STATUSES,
  PROPERTY_TYPE_LABELS,
  type AdminDashboardData,
  type ContactEnquiry,
  type EnquiryStatus,
  type OrderStatus,
  type QuoteOrder,
} from "@/lib/admin-data";
import { formatDate } from "@/lib/utils";

interface AdminDashboardProps {
  initialData: AdminDashboardData;
  adminUser: string;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminDashboard({
  initialData,
  adminUser,
}: AdminDashboardProps) {
  const router = useRouter();
  const [configured, setConfigured] = useState(initialData.configured);
  const [loadError, setLoadError] = useState(initialData.error);
  const [orders, setOrders] = useState<QuoteOrder[]>(initialData.orders);
  const [enquiries, setEnquiries] = useState<ContactEnquiry[]>(
    initialData.enquiries,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Order filters
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [propertyFilter, setPropertyFilter] = useState<string>("all");
  const [selectedOrder, setSelectedOrder] = useState<QuoteOrder | null>(null);
  const [orderDialogOpen, setOrderDialogOpen] = useState(false);

  // Enquiry filters
  const [enquirySearch, setEnquirySearch] = useState("");
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<string>("all");
  const [selectedEnquiry, setSelectedEnquiry] = useState<ContactEnquiry | null>(
    null,
  );
  const [enquiryDialogOpen, setEnquiryDialogOpen] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/admin/dashboard", {
        cache: "no-store",
      });
      if (response.status === 401) {
        router.refresh();
        return;
      }
      const data = (await response.json()) as AdminDashboardData;
      setConfigured(data.configured);
      setLoadError(data.error);
      setOrders(data.orders ?? []);
      setEnquiries(data.enquiries ?? []);
      toast.success("Dashboard refreshed");
    } catch {
      toast.error("Could not refresh data");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      router.refresh();
    } catch {
      setSigningOut(false);
      toast.error("Sign out failed");
    }
  }

  async function handleQuickOrderStatus(id: string, nextStatus: OrderStatus) {
    try {
      const response = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        order?: QuoteOrder;
        error?: string;
      };
      if (!response.ok || !data.order) {
        toast.error("Status update failed", { description: data.error });
        return;
      }
      setOrders((prev) =>
        prev.map((item) => (item.id === id ? data.order! : item)),
      );
      toast.success("Status updated", {
        description: `${data.order.reference} marked as ${ORDER_STATUS_META[nextStatus].label}.`,
      });
    } catch {
      toast.error("Network error updating status");
    }
  }

  const stats = useMemo(() => {
    const newOrders = orders.filter((o) => o.status === "new").length;
    const activeOrders = orders.filter(
      (o) => o.status === "confirmed" || o.status === "in_progress",
    ).length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in14Days = new Date(today);
    in14Days.setDate(in14Days.getDate() + 14);

    const upcomingMoves = orders.filter((o) => {
      if (o.status === "cancelled" || o.status === "completed") return false;
      const moveDate = new Date(o.moving_date);
      return moveDate >= today && moveDate <= in14Days;
    }).length;

    const newEnquiries = enquiries.filter((e) => e.status === "new").length;

    return {
      totalOrders: orders.length,
      newOrders,
      activeOrders,
      upcomingMoves,
      totalEnquiries: enquiries.length,
      newEnquiries,
    };
  }, [orders, enquiries]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (orderStatusFilter !== "all" && order.status !== orderStatusFilter) {
        return false;
      }
      if (
        propertyFilter !== "all" &&
        order.property_type !== propertyFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.reference.toLowerCase().includes(q) ||
        order.full_name.toLowerCase().includes(q) ||
        order.email.toLowerCase().includes(q) ||
        order.phone.toLowerCase().includes(q) ||
        order.moving_from.toLowerCase().includes(q) ||
        order.moving_to.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter, propertyFilter]);

  const filteredEnquiries = useMemo(() => {
    const q = enquirySearch.trim().toLowerCase();
    return enquiries.filter((enquiry) => {
      if (
        enquiryStatusFilter !== "all" &&
        enquiry.status !== enquiryStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        enquiry.reference.toLowerCase().includes(q) ||
        enquiry.name.toLowerCase().includes(q) ||
        enquiry.email.toLowerCase().includes(q) ||
        enquiry.subject.toLowerCase().includes(q) ||
        enquiry.message.toLowerCase().includes(q)
      );
    });
  }, [enquiries, enquirySearch, enquiryStatusFilter]);

  const scheduledMoves = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return [...orders]
      .filter((o) => o.status !== "cancelled" && o.status !== "completed")
      .filter((o) => new Date(o.moving_date) >= today)
      .sort(
        (a, b) =>
          new Date(a.moving_date).getTime() - new Date(b.moving_date).getTime(),
      );
  }, [orders]);

  const serviceBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders) {
      for (const svc of order.services ?? []) {
        counts.set(svc, (counts.get(svc) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [orders]);

  function handleExportCsv() {
    if (filteredOrders.length === 0) {
      toast.error("No orders to export");
      return;
    }

    const headers = [
      "Reference",
      "Status",
      "Customer",
      "Email",
      "Phone",
      "Moving From",
      "Moving To",
      "Move Date",
      "Property Type",
      "Services",
      "Quoted Price",
      "Assigned Crew",
      "Created At",
    ];

    const rows = filteredOrders.map((o) => [
      o.reference,
      o.status,
      o.full_name,
      o.email,
      o.phone,
      o.moving_from,
      o.moving_to,
      o.moving_date,
      PROPERTY_TYPE_LABELS[o.property_type] ?? o.property_type,
      (o.services ?? []).join(" | "),
      o.quoted_price ?? "",
      o.assigned_crew ?? "",
      o.created_at,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `prime-house-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-surface-subtle text-ink">
      {/* Top SaaS Navigation */}
      <header className="sticky top-0 z-30 border-b border-navy-800 bg-navy-950 text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo tone="inverse" />
            <span className="hidden h-5 w-px bg-white/15 sm:inline-block" />
            <Badge variant="inverse" className="hidden sm:inline-flex">
              Operations Portal
            </Badge>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-xs text-navy-300 md:inline">
              Signed in as <strong className="text-white">{adminUser}</strong>
            </span>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={refreshing}
              className="text-navy-200 hover:bg-white/10 hover:text-white"
            >
              <RefreshCw
                className={`size-4 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </Button>

            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-navy-200 hover:bg-white/10 hover:text-white"
            >
              <Link href="/" target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Live site</span>
              </Link>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
              className="text-navy-200 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-royal-700">
              Admin Operations
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Orders &amp; enquiries dashboard
            </h1>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
          >
            <Download className="size-4" aria-hidden="true" />
            Export orders CSV
          </Button>
        </div>

        {/* Honest Database Connection Banner */}
        {!configured && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <Database
              className="mt-0.5 size-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Supabase is not connected yet</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                Add <code className="rounded bg-amber-100 px-1 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                and <code className="rounded bg-amber-100 px-1 py-0.5">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
                to <code className="rounded bg-amber-100 px-1 py-0.5">.env.local</code>{" "}
                and create the <code className="rounded bg-amber-100 px-1 py-0.5">quote_requests</code>{" "}
                and <code className="rounded bg-amber-100 px-1 py-0.5">contact_messages</code>{" "}
                tables to receive and manage customer submissions.
              </p>
            </div>
          </div>
        )}

        {configured && loadError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Database query error</p>
              <p className="mt-1 text-xs">{loadError}</p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Quote orders
              </span>
              <ClipboardList
                className="size-4 text-royal-600"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">
              {stats.totalOrders}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              {stats.newOrders} new awaiting review
            </p>
          </div>

          <div className="rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Confirmed &amp; active
              </span>
              <Truck className="size-4 text-accent-600" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">
              {stats.activeOrders}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Booked or currently in progress
            </p>
          </div>

          <div className="rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Next 14 days
              </span>
              <CalendarClock
                className="size-4 text-navy-700"
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">
              {stats.upcomingMoves}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Scheduled upcoming moves
            </p>
          </div>

          <div className="rounded-xl border border-line bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Contact enquiries
              </span>
              <Inbox className="size-4 text-royal-600" aria-hidden="true" />
            </div>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">
              {stats.totalEnquiries}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              {stats.newEnquiries} unread messages
            </p>
          </div>
        </div>

        {/* Main Workspace Tabs */}
        <Tabs defaultValue="orders">
          <TabsList className="grid w-full grid-cols-2 sm:inline-flex sm:w-auto">
            <TabsTrigger value="orders">
              <ClipboardList className="size-4" aria-hidden="true" />
              Orders ({orders.length})
            </TabsTrigger>
            <TabsTrigger value="enquiries">
              <Mail className="size-4" aria-hidden="true" />
              Enquiries ({enquiries.length})
            </TabsTrigger>
            <TabsTrigger value="schedule">
              <CalendarClock className="size-4" aria-hidden="true" />
              Schedule ({scheduledMoves.length})
            </TabsTrigger>
            <TabsTrigger value="overview">
              <LayoutGrid className="size-4" aria-hidden="true" />
              Breakdown
            </TabsTrigger>
          </TabsList>

          {/* ORDERS TAB */}
          <TabsContent value="orders" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-xs sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  placeholder="Search reference, customer, email, phone or postcode..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="pl-9"
                  aria-label="Search orders"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:flex">
                <Select
                  value={orderStatusFilter}
                  onValueChange={setOrderStatusFilter}
                >
                  <SelectTrigger className="w-full sm:w-40" aria-label="Filter by status">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    {ORDER_STATUSES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {ORDER_STATUS_META[st].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={propertyFilter} onValueChange={setPropertyFilter}>
                  <SelectTrigger className="w-full sm:w-48" aria-label="Filter by property">
                    <SelectValue placeholder="All properties" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All property types</SelectItem>
                    {Object.entries(PROPERTY_TYPE_LABELS).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-12 text-center shadow-card">
                <ClipboardList
                  className="mx-auto size-8 text-ink-muted"
                  aria-hidden="true"
                />
                <p className="mt-3 font-display text-lg font-semibold text-ink">
                  No quote orders found
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {orders.length === 0
                    ? "New customer quote requests will appear here once submitted."
                    : "Try clearing or adjusting your search and status filters."}
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {filteredOrders.map((order) => {
                    const statusKey = ORDER_STATUSES.includes(
                      order.status as OrderStatus,
                    )
                      ? (order.status as OrderStatus)
                      : "new";
                    const meta = ORDER_STATUS_META[statusKey];

                    return (
                      <div
                        key={order.id}
                        className="rounded-xl border border-line bg-white p-4 shadow-card"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-semibold text-royal-700">
                              {order.reference}
                            </span>
                            <p className="mt-0.5 font-medium text-ink">
                              {order.full_name}
                            </p>
                          </div>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>

                        <div className="mt-3 space-y-1 text-xs text-ink-soft">
                          <p className="font-medium text-ink">
                            {order.moving_from} → {order.moving_to}
                          </p>
                          <p>
                            Move: {formatDate(order.moving_date)} ·{" "}
                            {PROPERTY_TYPE_LABELS[order.property_type] ??
                              order.property_type}
                          </p>
                          <p className="truncate text-ink-muted">
                            {(order.services ?? []).join(", ")}
                          </p>
                          {(order.quoted_price || order.assigned_crew) && (
                            <p className="pt-1 font-medium text-ink">
                              {[order.quoted_price, order.assigned_crew]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                          <Select
                            value={statusKey}
                            onValueChange={(val) =>
                              handleQuickOrderStatus(
                                order.id,
                                val as OrderStatus,
                              )
                            }
                          >
                            <SelectTrigger className="h-9 w-36 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ORDER_STATUSES.map((st) => (
                                <SelectItem key={st} value={st}>
                                  {ORDER_STATUS_META[st].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedOrder(order);
                              setOrderDialogOpen(true);
                            }}
                          >
                            Manage
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden overflow-hidden rounded-xl border border-line bg-white shadow-card md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface-subtle text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                        <th className="px-4 py-3">Reference</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Route &amp; move date</th>
                        <th className="px-4 py-3">Property &amp; services</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Quote / crew</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredOrders.map((order) => {
                        const statusKey = ORDER_STATUSES.includes(
                          order.status as OrderStatus,
                        )
                          ? (order.status as OrderStatus)
                          : "new";
                        const meta = ORDER_STATUS_META[statusKey];

                        return (
                          <tr
                            key={order.id}
                            className="transition-colors hover:bg-surface-subtle/60"
                          >
                            <td className="whitespace-nowrap px-4 py-3.5 align-top">
                              <span className="font-mono text-xs font-semibold text-royal-700">
                                {order.reference}
                              </span>
                              <p className="mt-1 text-xs text-ink-muted">
                                {formatDate(order.created_at)}
                              </p>
                            </td>

                            <td className="px-4 py-3.5 align-top">
                              <p className="font-medium text-ink">
                                {order.full_name}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-soft">
                                {order.email}
                              </p>
                              <p className="text-xs text-ink-muted">
                                {order.phone}
                              </p>
                            </td>

                            <td className="px-4 py-3.5 align-top">
                              <p className="font-medium text-ink">
                                {order.moving_from} → {order.moving_to}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-soft">
                                Move: {formatDate(order.moving_date)}
                              </p>
                            </td>

                            <td className="px-4 py-3.5 align-top">
                              <p className="text-xs font-medium text-ink">
                                {PROPERTY_TYPE_LABELS[order.property_type] ??
                                  order.property_type}
                              </p>
                              <p className="mt-0.5 max-w-[220px] truncate text-xs text-ink-muted">
                                {(order.services ?? []).join(", ")}
                              </p>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3.5 align-top">
                              <Select
                                value={statusKey}
                                onValueChange={(val) =>
                                  handleQuickOrderStatus(
                                    order.id,
                                    val as OrderStatus,
                                  )
                                }
                              >
                                <SelectTrigger className="h-8 w-36 text-xs">
                                  <Badge variant={meta.variant}>
                                    {meta.label}
                                  </Badge>
                                </SelectTrigger>
                                <SelectContent>
                                  {ORDER_STATUSES.map((st) => (
                                    <SelectItem key={st} value={st}>
                                      {ORDER_STATUS_META[st].label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </td>

                            <td className="px-4 py-3.5 align-top text-xs">
                              {order.quoted_price ? (
                                <p className="font-semibold text-ink">
                                  {order.quoted_price}
                                </p>
                              ) : (
                                <p className="text-ink-muted">Not quoted</p>
                              )}
                              {order.assigned_crew && (
                                <p className="mt-0.5 text-ink-soft">
                                  {order.assigned_crew}
                                </p>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setOrderDialogOpen(true);
                                }}
                              >
                                Manage
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              </>
            )}
          </TabsContent>

          {/* ENQUIRIES TAB */}
          <TabsContent value="enquiries" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-xs sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  placeholder="Search reference, sender, subject or message..."
                  value={enquirySearch}
                  onChange={(e) => setEnquirySearch(e.target.value)}
                  className="pl-9"
                  aria-label="Search enquiries"
                />
              </div>

              <Select
                value={enquiryStatusFilter}
                onValueChange={setEnquiryStatusFilter}
              >
                <SelectTrigger className="w-full sm:w-44" aria-label="Filter enquiries by status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {ENQUIRY_STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {ENQUIRY_STATUS_META[st].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {filteredEnquiries.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-12 text-center shadow-card">
                <Inbox
                  className="mx-auto size-8 text-ink-muted"
                  aria-hidden="true"
                />
                <p className="mt-3 font-display text-lg font-semibold text-ink">
                  No contact enquiries found
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  {enquiries.length === 0
                    ? "Messages sent through the contact form will appear here."
                    : "Try adjusting your search or status filter."}
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {filteredEnquiries.map((enquiry) => {
                    const statusKey = ENQUIRY_STATUSES.includes(
                      enquiry.status as EnquiryStatus,
                    )
                      ? (enquiry.status as EnquiryStatus)
                      : "new";
                    const meta = ENQUIRY_STATUS_META[statusKey];

                    return (
                      <div
                        key={enquiry.id}
                        className="rounded-xl border border-line bg-white p-4 shadow-card"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-semibold text-royal-700">
                              {enquiry.reference}
                            </span>
                            <p className="mt-0.5 font-medium text-ink">
                              {enquiry.name}
                            </p>
                          </div>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>

                        <div className="mt-2.5 space-y-1 text-xs text-ink-soft">
                          <p className="font-medium text-ink">
                            {enquiry.subject}
                          </p>
                          <p className="line-clamp-2 text-ink-soft">
                            {enquiry.message}
                          </p>
                          <p className="text-ink-muted">
                            {formatDate(enquiry.created_at)}
                          </p>
                        </div>

                        <div className="mt-3 flex justify-end border-t border-line pt-3">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedEnquiry(enquiry);
                              setEnquiryDialogOpen(true);
                            }}
                          >
                            Manage
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden overflow-hidden rounded-xl border border-line bg-white shadow-card md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface-subtle text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                        <th className="px-4 py-3">Reference</th>
                        <th className="px-4 py-3">Sender</th>
                        <th className="px-4 py-3">Subject &amp; message</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredEnquiries.map((enquiry) => {
                        const statusKey = ENQUIRY_STATUSES.includes(
                          enquiry.status as EnquiryStatus,
                        )
                          ? (enquiry.status as EnquiryStatus)
                          : "new";
                        const meta = ENQUIRY_STATUS_META[statusKey];

                        return (
                          <tr
                            key={enquiry.id}
                            className="transition-colors hover:bg-surface-subtle/60"
                          >
                            <td className="whitespace-nowrap px-4 py-3.5 align-top">
                              <span className="font-mono text-xs font-semibold text-royal-700">
                                {enquiry.reference}
                              </span>
                              <p className="mt-1 text-xs text-ink-muted">
                                {formatDate(enquiry.created_at)}
                              </p>
                            </td>

                            <td className="px-4 py-3.5 align-top">
                              <p className="font-medium text-ink">
                                {enquiry.name}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-soft">
                                {enquiry.email}
                              </p>
                              {enquiry.phone && (
                                <p className="text-xs text-ink-muted">
                                  {enquiry.phone}
                                </p>
                              )}
                            </td>

                            <td className="px-4 py-3.5 align-top">
                              <p className="font-medium text-ink">
                                {enquiry.subject}
                              </p>
                              <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-ink-soft">
                                {enquiry.message}
                              </p>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3.5 align-top">
                              <Badge variant={meta.variant}>{meta.label}</Badge>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setSelectedEnquiry(enquiry);
                                  setEnquiryDialogOpen(true);
                                }}
                              >
                                Manage
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              </>
            )}
          </TabsContent>

          {/* SCHEDULE TAB */}
          <TabsContent value="schedule" className="space-y-4">
            {scheduledMoves.length === 0 ? (
              <div className="rounded-xl border border-line bg-white p-12 text-center shadow-card">
                <CalendarClock
                  className="mx-auto size-8 text-ink-muted"
                  aria-hidden="true"
                />
                <p className="mt-3 font-display text-lg font-semibold text-ink">
                  No upcoming moves scheduled
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  Active quote requests with a future move date will appear here
                  in chronological order.
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {scheduledMoves.map((order) => {
                  const statusKey = ORDER_STATUSES.includes(
                    order.status as OrderStatus,
                  )
                    ? (order.status as OrderStatus)
                    : "new";
                  const meta = ORDER_STATUS_META[statusKey];

                  return (
                    <div
                      key={order.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-white p-4 shadow-card sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-navy-900 px-2.5 py-0.5 text-xs font-semibold text-white">
                            {formatDate(order.moving_date)}
                          </span>
                          <span className="font-mono text-xs font-semibold text-royal-700">
                            {order.reference}
                          </span>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>
                        <p className="font-display text-base font-semibold text-ink">
                          {order.full_name} ·{" "}
                          {PROPERTY_TYPE_LABELS[order.property_type] ??
                            order.property_type}
                        </p>
                        <p className="flex items-center gap-1.5 text-sm text-ink-soft">
                          <MapPin
                            className="size-3.5 shrink-0 text-ink-muted"
                            aria-hidden="true"
                          />
                          {order.moving_from} → {order.moving_to}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {order.assigned_crew && (
                          <span className="text-xs font-medium text-ink-soft">
                            {order.assigned_crew}
                          </span>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(order);
                            setOrderDialogOpen(true);
                          }}
                        >
                          Open order
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* OVERVIEW / BREAKDOWN TAB */}
          <TabsContent value="overview">
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-line bg-white p-6 shadow-card">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Order pipeline by status
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Current distribution across all {orders.length} quote orders.
                </p>

                <div className="mt-5 space-y-3">
                  {ORDER_STATUSES.map((st) => {
                    const count = orders.filter((o) => o.status === st).length;
                    const pct =
                      orders.length > 0
                        ? Math.round((count / orders.length) * 100)
                        : 0;

                    return (
                      <div key={st} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-ink">
                            {ORDER_STATUS_META[st].label}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-navy-800 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-line bg-white p-6 shadow-card">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Requested services
                </h2>
                <p className="mt-1 text-sm text-ink-soft">
                  Breakdown of services selected by customers in quote requests.
                </p>

                {serviceBreakdown.length === 0 ? (
                  <p className="mt-6 text-sm text-ink-muted">
                    No service data recorded yet.
                  </p>
                ) : (
                  <div className="mt-5 space-y-3">
                    {serviceBreakdown.map(([serviceName, count]) => {
                      const pct =
                        orders.length > 0
                          ? Math.round((count / orders.length) * 100)
                          : 0;

                      return (
                        <div key={serviceName} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-ink">
                              {serviceName}
                            </span>
                            <span className="text-xs text-ink-muted">
                              {count} orders
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full rounded-full bg-accent-600 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-line bg-surface-subtle p-3.5 text-xs text-ink-soft">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-accent-600"
                    aria-hidden="true"
                  />
                  <span>
                    To store internal notes, quoted prices and crew assignments in
                    Supabase, run{" "}
                    <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px]">
                      docs/supabase-admin-migration.sql
                    </code>{" "}
                    in your Supabase SQL editor.
                  </span>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <OrderDetailDialog
        order={selectedOrder}
        open={orderDialogOpen}
        onOpenChange={setOrderDialogOpen}
        onUpdated={(updated) => {
          setOrders((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
          setSelectedOrder(updated);
        }}
        onDeleted={(id) => {
          setOrders((prev) => prev.filter((item) => item.id !== id));
          setSelectedOrder(null);
        }}
      />

      <EnquiryDetailDialog
        enquiry={selectedEnquiry}
        open={enquiryDialogOpen}
        onOpenChange={setEnquiryDialogOpen}
        onUpdated={(updated) => {
          setEnquiries((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
          setSelectedEnquiry(updated);
        }}
        onDeleted={(id) => {
          setEnquiries((prev) => prev.filter((item) => item.id !== id));
          setSelectedEnquiry(null);
        }}
      />
    </div>
  );
}
