import { Users, MessageSquare, LayoutDashboard, Settings, Calendar, BookOpen, BookHeart, Percent, CalendarRange, ClipboardList, Package, Sparkles, Images, Calculator, ArrowLeftRight, Building2, Share2 } from 'lucide-react';

export const NAVIGATION = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { name: 'Calendar', href: '/calendar', icon: Calendar, group: 'Workspace' },
  { name: 'Bookings', href: '/bookings', icon: BookOpen, group: 'Workspace' },
  { name: 'Guestbook', href: '/guestbook', icon: BookHeart, group: 'Workspace' },
  { name: 'Live chat', href: '/live-chat', icon: MessageSquare, group: 'Workspace' },
  { name: 'Social media', href: '/social-media', icon: Share2, group: 'Workspace' },
  { name: 'Villa Facilities', href: '/villa-facilities', icon: Sparkles, group: 'Property' },
  { name: 'Inspection inventory', href: '/inspection-inventory', icon: ClipboardList, group: 'Property' },
  { name: 'Serviceable Items', href: '/servicable-items', icon: Package, group: 'Property' },
  { name: 'Villa Rate Plans', href: '/villa-rate-plans', icon: Calculator, group: 'Pricing' },
  { name: 'Parity Rates', href: '/parity-rates', icon: ArrowLeftRight, group: 'Pricing' },
  { name: 'Stay Campaigns', href: '/campaigns', icon: CalendarRange, group: 'Pricing' },
  { name: 'Discount Codes', href: '/discount-codes', icon: Percent, group: 'Pricing' },
  { name: 'Property Galleries', href: '/property-galleries', icon: Images, group: 'Property' },
  { name: 'Property Rentables', href: '/property-rentables', icon: Building2, group: 'Property' },
  { name: 'Users', href: '/users', icon: Users, group: 'Workspace' },
  { name: 'Settings', href: '/settings', icon: Settings },
];
