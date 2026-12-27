// Icons a category or goal can have. The name is what gets saved.
import {
  Award, Baby, Banknote, BookOpen, Briefcase, Building, Bus, Camera, Car, Coffee, Coins, Dumbbell, Ellipsis, Film,
  Fuel, Gamepad2, Gift, GraduationCap, HandCoins, Handshake, HeartPulse, House, Landmark, Laptop, Music, PawPrint,
  PenTool, Percent, PiggyBank, Plane, Receipt, RotateCcw, Shirt, ShoppingBag, ShoppingCart, Smartphone, Store, TrendingUp,
  Trophy, Users, Utensils, Wallet, Wifi, Zap,
} from 'lucide-react-native';

const ICONS = {
  award: Award, baby: Baby, banknote: Banknote, 'book-open': BookOpen, briefcase: Briefcase, building: Building,
  bus: Bus, camera: Camera, car: Car, coffee: Coffee, coins: Coins, dumbbell: Dumbbell, ellipsis: Ellipsis,
  film: Film, fuel: Fuel, gamepad: Gamepad2, gift: Gift, 'graduation-cap': GraduationCap, 'hand-coins': HandCoins,
  handshake: Handshake, 'heart-pulse': HeartPulse, house: House, landmark: Landmark, laptop: Laptop, music: Music,
  'paw-print': PawPrint, 'pen-tool': PenTool, percent: Percent, 'piggy-bank': PiggyBank, plane: Plane,
  receipt: Receipt, 'rotate-ccw': RotateCcw, shirt: Shirt, 'shopping-bag': ShoppingBag, 'shopping-cart': ShoppingCart,
  smartphone: Smartphone, store: Store, 'trending-up': TrendingUp, trophy: Trophy, users: Users, utensils: Utensils,
  wallet: Wallet, wifi: Wifi, zap: Zap,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name, color, size = 22 }: { name: string; color: string; size?: number }) {
  const Shape = ICONS[name as IconName] ?? Ellipsis;
  return <Shape color={color} size={size} />;
}
