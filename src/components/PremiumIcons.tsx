import type { ComponentType } from 'react';
import {
  AlertCircle as LucideAlertCircle,
  AlertTriangle as LucideAlertTriangle,
  ArrowLeft as LucideArrowLeft,
  ArrowRight as LucideArrowRight,
  ArrowUpRight as LucideArrowUpRight,
  Award as LucideAward,
  BadgeCheck as LucideBadgeCheck,
  Ban as LucideBan,
  BarChart3 as LucideBarChart3,
  Bell as LucideBell,
  Building2 as LucideBuilding2,
  CalendarCheck as LucideCalendarCheck,
  CalendarCheck2 as LucideCalendarCheck2,
  CalendarClock as LucideCalendarClock,
  Camera as LucideCamera,
  Check as LucideCheck,
  CheckCircle2 as LucideCheckCircle2,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  Clock as LucideClock,
  Coins as LucideCoins,
  Copy as LucideCopy,
  CreditCard as LucideCreditCard,
  Download as LucideDownload,
  Edit3 as LucideEdit3,
  Expand as LucideExpand,
  Eye as LucideEye,
  EyeOff as LucideEyeOff,
  FileCheck as LucideFileCheck,
  FileCheck2 as LucideFileCheck2,
  FileText as LucideFileText,
  FileWarning as LucideFileWarning,
  Film as LucideFilm,
  Flag as LucideFlag,
  Globe as LucideGlobe,
  GripVertical as LucideGripVertical,
  Headset as LucideHeadset,
  Heart as LucideHeart,
  History as LucideHistory,
  Info as LucideInfo,
  KeyRound as LucideKeyRound,
  LayoutDashboard as LucideLayoutDashboard,
  Link2 as LucideLink2,
  List as LucideList,
  Loader2 as LucideLoader2,
  Lock as LucideLock,
  LogOut as LucideLogOut,
  Mail as LucideMail,
  MailCheck as LucideMailCheck,
  MailPlus as LucideMailPlus,
  MapPin as LucideMapPin,
  Menu as LucideMenu,
  Minus as LucideMinus,
  MoreHorizontal as LucideMoreHorizontal,
  PauseCircle as LucidePauseCircle,
  Percent as LucidePercent,
  Phone as LucidePhone,
  PlayCircle as LucidePlayCircle,
  Plus as LucidePlus,
  Radio as LucideRadio,
  RefreshCw as LucideRefreshCw,
  RotateCcw as LucideRotateCcw,
  RotateCw as LucideRotateCw,
  Save as LucideSave,
  Search as LucideSearch,
  Send as LucideSend,
  Settings as LucideSettings,
  ShieldAlert as LucideShieldAlert,
  ShieldCheck as LucideShieldCheck,
  Smartphone as LucideSmartphone,
  Star as LucideStar,
  Trash2 as LucideTrash2,
  Upload as LucideUpload,
  User as LucideUser,
  UserCheck as LucideUserCheck,
  Users as LucideUsers,
  WifiOff as LucideWifiOff,
  X as LucideX,
  XCircle as LucideXCircle,
  type LucideProps,
} from 'lucide-react';

export type PremiumIconProps = LucideProps;

function createCleanIcon(Glyph: ComponentType<LucideProps>) {
  return function CleanIcon({ strokeWidth = 1.75, ...props }: PremiumIconProps) {
    return <Glyph strokeWidth={strokeWidth} {...props} />;
  };
}

// Clean architectural replacements for AI-cliche glyphs (zero 4-point AI stars or cartoon crowns)
export const Sparkles = createCleanIcon(LucideBadgeCheck);
export const Crown = createCleanIcon(LucideAward);
export const CalendarHeart = createCleanIcon(LucideCalendarCheck);

// Standard crisp geometric monoline icons
export const Heart = createCleanIcon(LucideHeart);
export const Star = createCleanIcon(LucideStar);
export const BadgeCheck = createCleanIcon(LucideBadgeCheck);
export const Radio = createCleanIcon(LucideRadio);

export const ShieldCheck = createCleanIcon(LucideShieldCheck);
export const ShieldAlert = createCleanIcon(LucideShieldAlert);
export const Lock = createCleanIcon(LucideLock);
export const KeyRound = createCleanIcon(LucideKeyRound);
export const Eye = createCleanIcon(LucideEye);
export const EyeOff = createCleanIcon(LucideEyeOff);
export const Ban = createCleanIcon(LucideBan);
export const Flag = createCleanIcon(LucideFlag);

export const ChevronLeft = createCleanIcon(LucideChevronLeft);
export const ChevronRight = createCleanIcon(LucideChevronRight);
export const ChevronDown = createCleanIcon(LucideChevronDown);
export const ArrowLeft = createCleanIcon(LucideArrowLeft);
export const ArrowRight = createCleanIcon(LucideArrowRight);
export const ArrowUpRight = createCleanIcon(LucideArrowUpRight);
export const Menu = createCleanIcon(LucideMenu);
export const MoreHorizontal = createCleanIcon(LucideMoreHorizontal);
export const List = createCleanIcon(LucideList);
export const LayoutDashboard = createCleanIcon(LucideLayoutDashboard);
export const Search = createCleanIcon(LucideSearch);
export const Expand = createCleanIcon(LucideExpand);
export const Link2 = createCleanIcon(LucideLink2);

export const CreditCard = createCleanIcon(LucideCreditCard);
export const Coins = createCleanIcon(LucideCoins);
export const Percent = createCleanIcon(LucidePercent);
export const Building2 = createCleanIcon(LucideBuilding2);

export const CalendarCheck2 = createCleanIcon(LucideCalendarCheck2);
export const CalendarClock = createCleanIcon(LucideCalendarClock);
export const Clock = createCleanIcon(LucideClock);
export const History = createCleanIcon(LucideHistory);

export const Check = createCleanIcon(LucideCheck);
export const CheckCircle2 = createCleanIcon(LucideCheckCircle2);
export const X = createCleanIcon(LucideX);
export const XCircle = createCleanIcon(LucideXCircle);
export const AlertCircle = createCleanIcon(LucideAlertCircle);
export const AlertTriangle = createCleanIcon(LucideAlertTriangle);
export const Info = createCleanIcon(LucideInfo);

export const Loader2 = createCleanIcon(LucideLoader2);
export const RefreshCw = createCleanIcon(LucideRefreshCw);
export const RotateCcw = createCleanIcon(LucideRotateCcw);
export const RotateCw = createCleanIcon(LucideRotateCw);

export const Camera = createCleanIcon(LucideCamera);
export const Film = createCleanIcon(LucideFilm);
export const PlayCircle = createCleanIcon(LucidePlayCircle);
export const PauseCircle = createCleanIcon(LucidePauseCircle);
export const Upload = createCleanIcon(LucideUpload);
export const Download = createCleanIcon(LucideDownload);

export const Headset = createCleanIcon(LucideHeadset);
export const Send = createCleanIcon(LucideSend);
export const Mail = createCleanIcon(LucideMail);
export const MailCheck = createCleanIcon(LucideMailCheck);
export const MailPlus = createCleanIcon(LucideMailPlus);
export const Phone = createCleanIcon(LucidePhone);
export const Smartphone = createCleanIcon(LucideSmartphone);

export const MapPin = createCleanIcon(LucideMapPin);
export const Globe = createCleanIcon(LucideGlobe);
export const Bell = createCleanIcon(LucideBell);

export const User = createCleanIcon(LucideUser);
export const UserCheck = createCleanIcon(LucideUserCheck);
export const Users = createCleanIcon(LucideUsers);
export const LogOut = createCleanIcon(LucideLogOut);
export const Settings = createCleanIcon(LucideSettings);
export const Edit3 = createCleanIcon(LucideEdit3);
export const Save = createCleanIcon(LucideSave);
export const Trash2 = createCleanIcon(LucideTrash2);

export const BarChart3 = createCleanIcon(LucideBarChart3);
export const FileText = createCleanIcon(LucideFileText);
export const FileCheck = createCleanIcon(LucideFileCheck);
export const FileCheck2 = createCleanIcon(LucideFileCheck2);
export const FileWarning = createCleanIcon(LucideFileWarning);
export const WifiOff = createCleanIcon(LucideWifiOff);
export const Minus = createCleanIcon(LucideMinus);
export const Plus = createCleanIcon(LucidePlus);
export const Copy = createCleanIcon(LucideCopy);
export const GripVertical = createCleanIcon(LucideGripVertical);
