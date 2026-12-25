import {
  ArrowLeft, ArrowRight, ArrowRightLeft, BadgeCheck, Bell, Camera, Check, ChevronRight, CircleAlert, CircleCheck, CircleDashed, CircleUser, CircleX, Clock, Copy, Download, Eye, FileText, Flag, Gamepad2, Headphones, House, Info, KeyRound, Laptop, LayoutDashboard, Link2, Lock, LogOut, MapPinOff, MessageCircle, Monitor, Moon, Package, Pause, Pencil, Phone, Play, Plug, Plus, QrCode, RotateCcw, Scale, ScanLine, ScrollText, Search, Send, Settings, ShieldAlert, Smartphone, Store, Sun, Tablet, Trash2, TriangleAlert, Tv, Upload, Users, Watch, WifiOff, X, type LucideProps,
} from "lucide-react";

const icons = {
  "arrow-left": ArrowLeft, "arrow-right": ArrowRight, transfer: ArrowRightLeft, "badge-check": BadgeCheck, bell: Bell, camera: Camera, check: Check, "chevron-right": ChevronRight, "circle-alert": CircleAlert, "circle-check": CircleCheck, "circle-dashed": CircleDashed, user: CircleUser, "circle-x": CircleX, clock: Clock, copy: Copy, download: Download, eye: Eye, file: FileText, flag: Flag, gamepad: Gamepad2, headphones: Headphones, home: House, info: Info, key: KeyRound, laptop: Laptop, dashboard: LayoutDashboard, link: Link2, lock: Lock, logout: LogOut, "map-pin-off": MapPinOff, message: MessageCircle, monitor: Monitor, moon: Moon, package: Package, pause: Pause, play: Play, pencil: Pencil, phone: Phone, plug: Plug, plus: Plus, qr: QrCode, "rotate-ccw": RotateCcw, scale: Scale, scan: ScanLine, scroll: ScrollText, search: Search, send: Send, settings: Settings, "shield-alert": ShieldAlert, smartphone: Smartphone, store: Store, sun: Sun, tablet: Tablet, trash: Trash2, "triangle-alert": TriangleAlert, tv: Tv, upload: Upload, users: Users, watch: Watch, "wifi-off": WifiOff, x: X,
};
export type IconName = keyof typeof icons;
export function Icon({ name, size = 20, ...p }: { name: string } & LucideProps) {
  const C = icons[name as IconName] ?? Package;
  return <C size={size} strokeWidth={1.9} aria-hidden {...p} />;
}
