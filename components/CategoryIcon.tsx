"use client";
import React from "react";
import {
  Banknote, Home, Receipt, Lightbulb, Flame, Armchair, Smartphone, Wifi, Tv, ShieldCheck, Landmark, FileText,
  ShoppingCart, UtensilsCrossed, Coffee, Bike, Fuel, CarTaxiFront, TrainFront, ParkingMeter, Car, ShoppingBag,
  Package, Gift, Music, Dumbbell, Stethoscope, Baby, HandHeart, GraduationCap, BookOpen, Clapperboard, Plane,
  Hotel, Scissors, Sparkles, HandCoins, PiggyBank, TrendingUp, CreditCard, Wallet, Laptop, Gem, LifeBuoy, Target,
  KeyRound, Siren, CarFront, SquareUserRound, SprayCan, Gamepad2, Newspaper, Glasses, HeartPulse, PawPrint, Martini, MoonStar
} from "lucide-react";

const MAP: Record<string, React.ComponentType<any>> = {
  "Salary": Banknote, "Freelance & Side Income": Banknote, "Bonus": Banknote, "Refunds & Cashback": Banknote,
  "Family Support Received": HandCoins, "Other Income": Banknote,
  "Rent": Home, "Rent Cheques": Receipt, "Maintenance & Service Charges": Home, "DEWA (Electricity & Water)": Lightbulb,
  "Gas": Flame, "Furniture & Home": Armchair,
  "Mobile": Smartphone, "Internet": Wifi, "TV & Cable": Tv, "Insurance": ShieldCheck, "Government Fees & Visa": Landmark,
  "Bank Charges & Fees": Landmark,
  "Groceries": ShoppingCart, "Restaurants": UtensilsCrossed, "Cafes & Coffee": Coffee, "Food Delivery": Bike,
  "Fast Food": UtensilsCrossed, "Water & Snacks": Coffee,
  "Fuel": Fuel, "Ride Apps": CarTaxiFront, "Metro, Bus & Nol": TrainFront, "Parking & Salik": ParkingMeter,
  "Car Loan & Service": Car, "Taxi": CarTaxiFront,
  "Clothing & Fashion": ShoppingBag, "Luxury & Designer": Gem, "Electronics": Laptop, "Online Shopping": Package,
  "Malls & General POS": ShoppingBag, "Home & Decor": Armchair, "Gifts": Gift,
  "Streaming": Tv, "Music": Music, "Apps & Cloud": Tv, "Gym Membership": Dumbbell, "Software": Tv,
  "Doctor & Clinic": Stethoscope, "Pharmacy": Stethoscope, "Dental": Stethoscope, "Insurance Claims": ShieldCheck,
  "Fitness & Sports": Dumbbell,
  "Kids & School Fees": GraduationCap, "Nanny & Maid": HandHeart, "Remittance": HandCoins, "Pocket Money": Baby,
  "Baby & Kids Items": Baby,
  "Tuition & Courses": GraduationCap, "Books & Supplies": BookOpen, "Exams & Certificates": GraduationCap,
  "Entertainment & Cinema": Clapperboard, "Travel & Flights": Plane, "Hotels": Hotel, "Salon & Beauty": Scissors,
  "Hobbies": Sparkles, "Dining Out Events": Sparkles, "Donations & Charity": HandHeart,
  "Savings": PiggyBank, "Investments": TrendingUp, "Loan & EMI": Landmark, "Credit Card Payments": CreditCard,
  "ATM Withdrawals": Banknote, "Transfers": Wallet, "BNPL": Receipt, "Uncategorized": Package,
  "Deposits & Agency Fees": KeyRound, "Fines & Penalties": Siren, "Car Rental & Sharing": CarFront,
  "Driving School & Licence": SquareUserRound, "Jewellery, Watches & Gold": Gem, "Perfume & Oud": SprayCan,
  "Gaming": Gamepad2, "Memberships & News": Newspaper, "Optical & Vision": Glasses, "Therapy & Wellness": HeartPulse,
  "Pets": PawPrint, "Nightlife & Bars": Martini, "Religious Travel & Events": MoonStar,
};

const GOAL_MAP: Record<string, React.ComponentType<any>> = {
  "🎯": Target, "✈️": Plane, "💻": Laptop, "🏠": Home, "🚗": Car, "💍": Gem, "🎓": GraduationCap, "🛟": LifeBuoy,
  target: Target, plane: Plane, laptop: Laptop, home: Home, car: Car, gem: Gem, grad: GraduationCap, lifebuoy: LifeBuoy,
};
export const GOAL_CHOICES = [
  { key: "target", Icon: Target }, { key: "plane", Icon: Plane }, { key: "laptop", Icon: Laptop },
  { key: "home", Icon: Home }, { key: "car", Icon: Car }, { key: "gem", Icon: Gem },
  { key: "grad", Icon: GraduationCap }, { key: "lifebuoy", Icon: LifeBuoy },
];

export default function CategoryIcon({ category, color = "#2C2C2E", size = 16, box = 36 }: { category: string; color?: string; size?: number; box?: number }) {
  const Icon = MAP[category] || Package;
  return (
    <span className="rounded-full flex items-center justify-center shrink-0" style={{ width: box, height: box, background: `${color}22` }}>
      <Icon style={{ width: size, height: size, color }} strokeWidth={1.8} />
    </span>
  );
}

export function GoalIcon({ value, size = 18, box = 44 }: { value: string; size?: number; box?: number }) {
  const Icon = GOAL_MAP[value] || Target;
  return (
    <span className="rounded-full bg-brand-foam flex items-center justify-center shrink-0" style={{ width: box, height: box }}>
      <Icon className="text-brand-bright" style={{ width: size, height: size }} strokeWidth={1.8} />
    </span>
  );
}
