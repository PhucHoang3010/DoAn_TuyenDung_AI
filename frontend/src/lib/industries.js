import {
  Briefcase,
  Calculator,
  ConciergeBell,
  Factory,
  GraduationCap,
  Headphones,
  Megaphone,
  Monitor,
  Palette,
  Stethoscope,
  TrendingUp,
  Truck,
  Users,
} from "lucide-react";

// Icon cho từng ngành (mã ngành lấy từ bảng industries trong db/schema.sql).
// Tên ngành luôn lấy từ API (/jobs/meta) để cập nhật danh mục trong DB không cần sửa code.
const INDUSTRY_ICONS = {
  it: Monitor,
  marketing: Megaphone,
  sales: TrendingUp,
  finance: Calculator,
  hr: Users,
  "customer-service": Headphones,
  design: Palette,
  logistics: Truck,
  manufacturing: Factory,
  education: GraduationCap,
  healthcare: Stethoscope,
  hospitality: ConciergeBell,
};

export const industryIcon = (code) => INDUSTRY_ICONS[code] ?? Briefcase;
