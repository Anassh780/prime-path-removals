"use client";

import { useEffect, useState } from "react";
import { Mail, Phone, Trash2, User } from "lucide-react";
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
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ENQUIRY_STATUS_META,
  ENQUIRY_STATUSES,
  type ContactEnquiry,
  type EnquiryStatus,
} from "@/lib/admin-data";
import { formatDate, formatPhoneHref } from "@/lib/utils";

interface EnquiryDetailDialogProps {
  enquiry: ContactEnquiry | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: (enquiry: ContactEnquiry) => void;
  onDeleted: (id: string) => void;
}

export function EnquiryDetailDialog({
  enquiry,
  open,
  onOpenChange,
  onUpdated,
  onDeleted,
}: EnquiryDetailDialogProps) {
  const [status, setStatus] = useState<EnquiryStatus>("new");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!enquiry) return;
    const validStatus = ENQUIRY_STATUSES.includes(
      enquiry.status as EnquiryStatus,
    )
      ? (enquiry.status as EnquiryStatus)
      : "new";
    setStatus(validStatus);
    setAdminNotes(enquiry.admin_notes ?? "");
    setConfirmDelete(false);
  }, [enquiry]);

  if (!enquiry) return null;

  const statusMeta =
    ENQUIRY_STATUS_META[(enquiry.status as EnquiryStatus) ?? "new"] ??
    ENQUIRY_STATUS_META.new;

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enquiry) return;
    setSaving(true);

    try {
      const response = await fetch(`/api/admin/enquiries/${enquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          admin_notes: adminNotes.trim() || null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        enquiry?: ContactEnquiry;
        error?: string;
        schemaWarning?: string;
      };

      if (!response.ok || !data.enquiry) {
        toast.error("Could not update enquiry", {
          description: data.error ?? "Please try again.",
        });
        setSaving(false);
        return;
      }

      onUpdated(data.enquiry);
      if (data.schemaWarning) {
        toast.success("Enquiry status updated", {
          description: data.schemaWarning,
        });
      } else {
        toast.success("Enquiry updated", {
          description: `${data.enquiry.reference} has been saved.`,
        });
      }
      onOpenChange(false);
    } catch {
      toast.error("Network error", {
        description: "Unable to save enquiry changes.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!enquiry) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    try {
      const response = await fetch(`/api/admin/enquiries/${enquiry.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error("Could not delete enquiry", {
          description: data.error ?? "Please try again.",
        });
        setDeleting(false);
        return;
      }

      toast.success("Enquiry deleted", {
        description: `${enquiry.reference} was removed.`,
      });
      onDeleted(enquiry.id);
      onOpenChange(false);
    } catch {
      toast.error("Network error", {
        description: "Unable to delete enquiry.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2.5 pr-6">
            <span className="font-mono text-xs font-semibold text-royal-700">
              {enquiry.reference}
            </span>
            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
          </div>
          <DialogTitle className="mt-1 font-display text-xl">
            {enquiry.subject}
          </DialogTitle>
          <DialogDescription>
            Received {formatDate(enquiry.created_at)}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-5">
          <div className="space-y-2 rounded-xl border border-line bg-surface-subtle p-4 text-sm">
            <div className="flex items-center gap-2 text-ink">
              <User className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="font-medium">{enquiry.name}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <a
                href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject} (${enquiry.reference})`)}`}
                className="truncate text-royal-700 underline-offset-2 hover:underline"
              >
                {enquiry.email}
              </a>
            </div>
            {enquiry.phone && (
              <div className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <a
                  href={formatPhoneHref(enquiry.phone)}
                  className="text-royal-700 underline-offset-2 hover:underline"
                >
                  {enquiry.phone}
                </a>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
              Message
            </p>
            <div className="mt-2 whitespace-pre-wrap rounded-xl border border-line bg-surface-subtle p-3.5 text-sm leading-relaxed text-ink-soft">
              {enquiry.message}
            </div>
          </div>

          <form
            onSubmit={handleSave}
            className="space-y-4 border-t border-line pt-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="enquiry-status">Status</Label>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as EnquiryStatus)}
              >
                <SelectTrigger id="enquiry-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENQUIRY_STATUSES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {ENQUIRY_STATUS_META[item].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="enquiry-admin-notes">Internal notes</Label>
              <Textarea
                id="enquiry-admin-notes"
                rows={3}
                placeholder="Notes about response sent or follow-up needed..."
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
                {confirmDelete ? "Confirm delete" : "Delete enquiry"}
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
