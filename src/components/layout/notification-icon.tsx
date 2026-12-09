import type { NotificationType } from "@/generated/prisma/enums";
import {
  BellRing,
  CircleCheck,
  CircleX,
  Clock,
  HandCoins,
  Handshake,
  PackageCheck,
  Star,
  Trash2,
} from "lucide-react";

/**
 * One glyph per event. Shared by the header panel and the full page so a
 * notification looks the same in both places — the panel is a preview of the
 * page, not a different list.
 */
const ICONS: Record<NotificationType, typeof BellRing> = {
  ORDER_PLACED: HandCoins,
  ORDER_CONFIRMED: Handshake,
  PICKUP_READY: PackageCheck,
  ORDER_COMPLETED: CircleCheck,
  ORDER_CANCELLED: CircleX,
  RESERVATION_EXPIRING: Clock,
  RESERVATION_EXPIRED: Clock,
  ITEM_SOLD: CircleCheck,
  NEW_REVIEW: Star,
  LISTING_REMOVED: Trash2,
};

export function NotificationIcon({
  type,
  className,
}: {
  type: NotificationType;
  className?: string;
}) {
  const Glyph = ICONS[type] ?? BellRing;
  return <Glyph className={className} aria-hidden />;
}
