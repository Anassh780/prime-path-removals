"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  Mail,
  MapPin,
  Phone,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ORDER_STATUS_META,
  ORDER_STATUSES,
  PROPERTY_TYPE_LABELS,
  type OrderStatus,
  type QuoteOrder,
} from "@/lib/admin-data";
import { formatDate, formatPhoneHref } from "@/lib/utils";

interface OrderDetailDialogProps {
  order: QuoteOrder | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (order: QuoteOrder) => void;
  onDeleted: (id: string) => void;
}

export function OrderDetailDialog({
  order,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: OrderDetailDialogProps) {
  const [status, setStatus] = useState<OrderStatus>("new");
  const [quotedPrice, setQuotedPrice] = useState("");
  const [assignedCrew, setAssignedCrew] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!order) return;
    const validStatus = ORDER_STATUSES.includes(order.status as OrderStatus)
      ? (order.status as OrderStatus)
      : "new";
    setStatus(validStatus);
    setQuotedPrice(order.quoted_price ?? "");
    setAssignedCrew(order.assigned_crew ?? "");
    setAdminNotes(order.admin_notes ?? "");
    setConfirmDelete(false);
  }, [order]);

  if (!order) return null;

  const statusMeta =
    ORDER_STATUS_META[(order.status as OrderStatus) ?? "new"] ??
    ORDER_STATUS_META.new;

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order) return;
    setSaving(true);

    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          quoted_price: quotedPrice.trim() || null,
          assigned_crew: assignedCrew.trim() || null,
          admin_notes: adminNotes.trim() || null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        order?: QuoteOrder;
        error?: string;
        schemaWarning?: string;
      };

      if (!response.ok || !data.order) {
        toast.error("Could not update order", {
          description: data.error ?? "Please try again.",
        });
        setSaving(false);
        return;
      }

      onUpdated(data.order);
      if (data.schemaWarning) {
        toast.success("Order status updated", {
          description: data.schemaWarning,
        });
      } else {
        toast.success("Order updated", {
          description: `${data.order.reference} has been saved.`,
        });
      }
      onOpenChange(false);
    } catch {
      toast.error("Network error", {
        description: "Unable to save order changes.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!order) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/orders/${order.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error("Could not delete order", {
          description: data.error ?? "Please try again.",
        });
        setDeleting(false);
        return;
      }

      toast.success("Order deleted", {
        description: `${order.reference} was removed.`,
      });
      onDeleted(order.id);
      onOpenChange(false);
    } catch {
      toast.error("Network error", {
        description: "Unable to delete order.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2.5 pr-6">
            <span className="font-mono text-xs font-semibold text-royal-700">
              {order.reference}
            </span>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
          <DialogTitle className="mt-1 font-display text-xl">
            {order.full_name}
          </DialogTitle>
          <DialogDescription>
            Submitted {formatDate(order.created_at)} ·{" "}
            {PROPERTY_TYPE_LABELS[order.property_type] ?? order.property_type}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-5">
          {/* Customer & Move Summary */}
          <div className="grid gap-3 rounded-xl border border-line bg-surface-subtle p-4 sm:grid-cols-2">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-ink">
                <User className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="font-medium">{order.full_name}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <a
                  href={`mailto:${order.email}`}
                  className="truncate text-royal-700 underline-offset-2 hover:underline"
                >
                  {order.email}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <a
                  href={formatPhoneHref(order.phone)}
                  className="text-royal-700 underline-offset-2 hover:underline"
                >
                  {order.phone}
                </a>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-start gap-2 text-ink">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-medium">{order.moving_from}</span>
                  {" → "}
                  <span className="font-medium">{order.moving_to}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-ink-soft">
                <Calendar
                  className="size-4 shrink-0 text-ink-muted"
                  aria-hidden="true"
                />
                <span>Move date: {formatDate(order.moving_date)}</span>
              </div>
              {order.referral_source && (
                <p className="text-xs text-ink-muted">
                  Referral: {order.referral_source}
                </p>
              )}
            </div>
          </div>

          {/* Requested Services */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Requested services
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {order.services.map((service) => (
                <Badge key={service} variant="navy">
                  {service}
                </Badge>
              ))}
            </div>
          </div>

          {/* Customer Notes & Specifications */}
          {order.additional_info && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Move specifications &amp; customer notes
              </p>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-surface-subtle p-3.5 font-sans text-sm leading-relaxed text-ink-soft">
                {order.additional_info}
              </pre>
            </div>
          )}

          {/* Management Form */}
          <form
            onSubmit={handleSave}
            className="space-y-4 border-t border-line pt-4"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="order-status">Order status</Label>
                <Select
                  value={status}
                  onValueChange={(value) => setStatus(value as OrderStatus)}
                >
                  <SelectTrigger id="order-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_STATUSES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {ORDER_STATUS_META[item].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-quoted-price">Quoted price</Label>
                <Input
                  id="order-quoted-price"
                  placeholder="e.g. £680"
                  value={quotedPrice}
                  onChange={(e) => setQuotedPrice(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-assigned-crew">Assigned crew / van</Label>
                <Input
                  id="order-assigned-crew"
                  placeholder="e.g. Luton Van 1 · 2 movers"
                  value={assignedCrew}
                  onChange={(e) => setAssignedCrew(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="order-admin-notes">Internal operations notes</Label>
              <Textarea
                id="order-admin-notes"
                rows={3}
                placeholder="Parking permits, access notes, follow-up reminders..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDelete}
                loading={deleting}
                loadingText="Deleting..."
                className={
                  confirmDelete
                    ? "border-red-300 bg-red-50 text-red-700 hover:border-red-400 hover:bg-red-100"
                    : "text-red-700 hover:border-red-200 hover:bg-red-50"
                }
              >
                <Trash2 className="size-4" aria-hidden="true" />
                {confirmDelete ? "Confirm permanent delete" : "Delete order"}
              </Button>

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  loading={saving}
                  loadingText="Saving..."
                >
                  Save changes
                </Button>
              </div>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
