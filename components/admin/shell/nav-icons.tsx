import {
  Activity,
  Calendar,
  CornerDownLeft,
  FileText,
  Folders,
  History,
  Inbox,
  type LucideIcon,
  Package,
  Receipt,
  Settings,
  Shield,
  Ticket,
  Users,
} from "lucide-react";

import type { AdminNavIcon } from "@/lib/admin/nav";

export const NAV_ICONS: Record<AdminNavIcon, LucideIcon> = {
  activity: Activity,
  package: Package,
  folders: Folders,
  receipt: Receipt,
  users: Users,
  calendar: Calendar,
  ticket: Ticket,
  "file-text": FileText,
  inbox: Inbox,
  "corner-down-left": CornerDownLeft,
  settings: Settings,
  shield: Shield,
  history: History,
};
