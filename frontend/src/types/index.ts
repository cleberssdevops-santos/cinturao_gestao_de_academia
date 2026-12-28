export type Role = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'MANAGER' | 'USER';

export type Belt =
  | 'WHITE'
  | 'GREY'
  | 'YELLOW'
  | 'ORANGE'
  | 'GREEN'
  | 'BLUE'
  | 'PURPLE'
  | 'BROWN'
  | 'BLACK';

export type AthleteStatus = 'ACTIVE' | 'INACTIVE' | 'FROZEN';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  role?: Role;
  branding?: TenantBranding;
}

export interface TenantBranding {
  logoData: string | null;
  primaryColor: string | null;
  sidebarColor: string | null;
  brandName: string | null;
  brandTagline: string | null;
  brandDescription: string | null;
}

export interface AuthResponse {
  user: User;
  tenant: Tenant;
  role: Role;
  availableTenants: Tenant[];
  accessToken?: string;
}

export interface Athlete {
  id: string;
  tenantId: string;
  fullName: string;
  nickname: string | null;
  photoUrl: string | null;
  cpf: string | null;
  birthDate: string | null;
  gender: string | null;
  email: string | null;
  phone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  guardianEmail: string | null;
  belt: Belt;
  stripes: number;
  weightCategory: string | null;
  enrollmentDate: string;
  status: AthleteStatus;
  medicalClearance: boolean;
  healthNotes: string | null;
  exitReason?: string | null;
  notes: string | null;
  classGroups?: AthleteClassGroup[];
  medicalStatus?: MedicalStatus;
  medicalExpiresAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MedicalStatus = 'OK' | 'EXPIRING' | 'EXPIRED' | 'PENDING';

export type DocumentType =
  | 'MEDICAL_CERTIFICATE'
  | 'IMAGE_TERM'
  | 'REGISTRATION_FORM'
  | 'OTHER';

export interface AthleteDocument {
  id: string;
  athleteId: string;
  type: DocumentType;
  title: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  issuedAt: string | null;
  expiresAt: string | null;
  expired: boolean;
  createdAt: string;
}

export interface AthleteOverviewResponse {
  athlete: Athlete;
  stats: {
    totalClasses: number;
    classesLast30Days: number;
    streak: number;
    lastCheckInAt: string | null;
  };
  recentAttendances: {
    id: string;
    checkInDate: string;
    classGroup: { id: string; name: string; startTime: string; endTime: string };
  }[];
  beltHistory: BeltHistoryItem[];
  documents: AthleteDocument[];
}

export interface ArchivedAthletesResponse {
  athletes: Athlete[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface ImportRow {
  line: number;
  fullName: string;
  nickname: string | null;
  cpf: string | null;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  belt: Belt;
  stripes: number;
  classGroupName: string | null;
  classGroupId: string | null;
  enrollmentDate: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  notes: string | null;
  errors: string[];
  duplicate: boolean;
  duplicateReason: string | null;
  status: 'valid' | 'invalid' | 'duplicate';
}

export interface ImportPreview {
  rows: ImportRow[];
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
}

export interface ImportResult {
  message: string;
  imported: number;
  skipped: number;
  invalidCount: number;
  duplicateCount: number;
  failures: { line: number; name: string; reason: string }[];
}

export interface DuplicateGroup {
  key: string;
  field: 'cpf' | 'email' | 'phone';
  value: string;
  athletes: Athlete[];
}

export interface AthleteClassGroup {
  id: string;
  name: string;
}

export interface AthletesSummary {
  total: number;
  active: number;
  inactive: number;
  frozen: number;
  byBelt: Record<string, number>;
}

export interface AthletesListResponse {
  athletes: Athlete[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  summary: AthletesSummary;
}

export interface TenantItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  usersCount: number;
  athletesCount: number;
  createdAt: string;
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: Role;
  createdById?: string | null;
  createdByName?: string | null;
  canDelete?: boolean;
  joinedAt: string;
  createdAt: string;
}

export interface ClassGroup {
  id: string;
  name: string;
  instructorName: string | null;
  daysOfWeek: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  attendancesCount: number;
  studentsCount: number;
  createdAt: string;
}

export interface ClassAthlete {
  id: string;
  fullName: string;
  nickname: string | null;
  photoUrl: string | null;
  belt: Belt;
  stripes: number;
  status: AthleteStatus;
  phone: string | null;
}

export interface AttendanceItem {
  id: string;
  athleteId: string;
  classGroupId: string;
  checkInDate: string;
  createdAt: string;
  athlete: {
    id: string;
    fullName: string;
    nickname: string | null;
    photoUrl: string | null;
    belt: Belt;
    stripes: number;
  };
  classGroup: {
    id: string;
    name: string;
    startTime: string;
    endTime: string;
  };
}

export interface BeltHistoryItem {
  id: string;
  athleteId: string;
  belt: Belt;
  stripes: number;
  promotedAt: string;
  classesCountAtPromotion: number;
  promotedBy: string | null;
  notes: string | null;
  createdAt: string;
}

export interface GraduationCandidate {
  athlete: {
    id: string;
    fullName: string;
    nickname: string | null;
    photoUrl: string | null;
    belt: Belt;
    stripes: number;
    enrollmentDate: string;
  };
  totalClasses: number;
  classesSincePromotion: number;
  classesPerStripe: number;
  progressPercent: number;
  isEligible: boolean;
  lastPromotionAt: string | null;
  lastCheckInAt: string | null;
}

export interface GraduationsResponse {
  classesPerStripe: number;
  summary: {
    totalActive: number;
    eligibleCount: number;
    nearCount: number;
  };
  candidates: GraduationCandidate[];
}

export interface AthleteHistoryResponse {
  athlete: Athlete;
  totalClasses: number;
  classesSincePromotion: number;
  classesPerStripe: number;
  progressPercent: number;
  history: BeltHistoryItem[];
}
