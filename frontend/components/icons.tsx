'use client';

// One icon set for the whole app: Phosphor (a hand-drawn, consistent family), regular weight by default.
// Exported under the names the screens use, so every icon comes from here.
import type { ComponentType } from 'react';
import type { IconProps } from '@phosphor-icons/react';
import {
  Archive as PArchive, ArrowLeft as PArrowLeft, ArrowRight as PArrowRight, ArrowsClockwise as PArrowsClockwise, ArrowsDownUp as PArrowsDownUp, Backspace as PBackspace, BatteryHigh as PBatteryHigh, Camera as PCamera, Car as PCar, CaretDown as PCaretDown, CaretLeft as PCaretLeft, CaretRight as PCaretRight, ChartBar as PChartBar, Check as PCheck, CheckCircle as PCheckCircle, CircleNotch as PCircleNotch, ClockCounterClockwise as PClockCounterClockwise, Crosshair as PCrosshair, CurrencyInr as PCurrencyInr, DeviceMobile as PDeviceMobile, DownloadSimple as PDownloadSimple, Envelope as PEnvelope, FileText as PFileText, Fire as PFire, Flag as PFlag, FloppyDisk as PFloppyDisk, Funnel as PFunnel, Globe as PGlobe, Headset as PHeadset, House as PHouse, Image as PImage, Images as PImages, Info as PInfo, Keyboard as PKeyboard, Lightning as PLightning, LightningSlash as PLightningSlash, List as PList, Lock as PLock, MagnifyingGlass as PMagnifyingGlass, MapPin as PMapPin, MapTrifold as PMapTrifold, Microphone as PMicrophone, Minus as PMinus, Moon as PMoon, NavigationArrow as PNavigationArrow, Phone as PPhone, Plus as PPlus, Prohibit as PProhibit, Pulse as PPulse, Question as PQuestion, Scan as PScan, ShareNetwork as PShareNetwork, ShieldCheck as PShieldCheck, ShieldWarning as PShieldWarning, SignIn as PSignIn, SignOut as PSignOut, Siren as PSiren, Sparkle as PSparkle, SquaresFour as PSquaresFour, Star as PStar, Trash as PTrash, TrendUp as PTrendUp, UploadSimple as PUploadSimple, UserCheck as PUserCheck, UserCircle as PUserCircle, UserPlus as PUserPlus, Users as PUsers, Vibrate as PVibrate, Warning as PWarning, X as PX, XCircle as PXCircle,
} from '@phosphor-icons/react';

type Props = IconProps & { strokeWidth?: number };
const make = (P: ComponentType<IconProps>) => {
  const Icon = ({ strokeWidth, className = '', weight, ...rest }: Props) => (
    // a filled star (fill-* class) or a thicker stroke map to Phosphor's own weights
    <P weight={weight || (className.includes('fill-') ? 'fill' : strokeWidth && strokeWidth > 2.2 ? 'bold' : 'regular')} className={className} {...rest} />
  );
  return Icon;
};

export const Activity = make(PPulse);
export const AlertTriangle = make(PWarning);
export const Archive = make(PArchive);
export const ArrowLeft = make(PArrowLeft);
export const ArrowRight = make(PArrowRight);
export const ArrowUpDown = make(PArrowsDownUp);
export const Ban = make(PProhibit);
export const BarChart3 = make(PChartBar);
export const Battery = make(PBatteryHigh);
export const Camera = make(PCamera);
export const Car = make(PCar);
export const Check = make(PCheck);
export const CheckCircle = make(PCheckCircle);
export const CheckCircle2 = make(PCheckCircle);
export const ChevronDown = make(PCaretDown);
export const ChevronLeft = make(PCaretLeft);
export const ChevronRight = make(PCaretRight);
export const CircleHelp = make(PQuestion);
export const Clock = make(PClockCounterClockwise);
export const Delete = make(PBackspace);
export const Download = make(PDownloadSimple);
export const FileText = make(PFileText);
export const Filter = make(PFunnel);
export const Flag = make(PFlag);
export const Flame = make(PFire);
export const Globe = make(PGlobe);
export const Home = make(PHouse);
export const Image = make(PImage);
export const ImagePlus = make(PImages);
export const IndianRupee = make(PCurrencyInr);
export const Info = make(PInfo);
export const Keyboard = make(PKeyboard);
export const LayoutDashboard = make(PSquaresFour);
export const Loader2 = make(PCircleNotch);
export const LocateFixed = make(PCrosshair);
export const Lock = make(PLock);
export const LogIn = make(PSignIn);
export const LogOut = make(PSignOut);
export const Mail = make(PEnvelope);
export const Map = make(PMapTrifold);
export const MapPin = make(PMapPin);
export const Menu = make(PList);
export const Mic = make(PMicrophone);
export const Minus = make(PMinus);
export const MonitorSmartphone = make(PDeviceMobile);
export const Moon = make(PMoon);
export const Navigation = make(PNavigationArrow);
export const Phone = make(PPhone);
export const Plus = make(PPlus);
export const RefreshCw = make(PArrowsClockwise);
export const Save = make(PFloppyDisk);
export const ScanLine = make(PScan);
export const Search = make(PMagnifyingGlass);
export const Share2 = make(PShareNetwork);
export const ShieldAlert = make(PShieldWarning);
export const ShieldCheck = make(PShieldCheck);
export const Sparkles = make(PSparkle);
export const Star = make(PStar);
export const Trash2 = make(PTrash);
export const TrendingUp = make(PTrendUp);
export const Upload = make(PUploadSimple);
export const User = make(PUserCircle);
export const UserCheck = make(PUserCheck);
export const UserPlus = make(PUserPlus);
export const Users = make(PUsers);
export const Vibrate = make(PVibrate);
export const X = make(PX);
export const XCircle = make(PXCircle);
export const Zap = make(PLightning);
export const ZapOff = make(PLightningSlash);
export const Siren = make(PSiren);
export const Headset = make(PHeadset);
