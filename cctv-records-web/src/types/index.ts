// Mirrors the NestJS backend (src/site/site.schema.ts, src/user/role.enum.ts).

export enum Role {
  ADMIN = "admin",
  MANAGER = "manager",
  TECHNICIAN = "technician",
}

export enum RmsScope {
  RMS = "RMS",
  SMART_LOCK = "SMART_LOCK",
  SMART_METER = "SMART_METER",
  RMS_SERVICE = "RMS_SERVICE",
  SIM_SWAP = "SIM_SWAP",
  CCTV = "CCTV",
  LEGACY_POO_METER = "LEGACY_POO_METER",
  COLLOCATION_METER = "COLLOCATION_METER",
}

// Program a site belongs to; chosen before the project scope. Programs are
// managed on the server (admins can add/delete), so a site stores the key.
export type ProjectProgram = string;

export interface ProjectProgramItem {
  _id: string;
  key: string;
  label: string;
  siteCount: number;
}

export enum SiteStatusFilter {
  CREATED = "created",
  ASSIGNED = "assigned",
  PROCESSING = "processing",
  COMPLETED = "completed",
  REVIEWED = "reviewed",
}

export interface ImagedSerialTag {
  serialNumber?: string;
  serialImage?: string;
  tagNumber?: string;
  tagImage?: string;
}

export interface SimSwapPair {
  newSerialNumber?: string;
  newSerialImage?: string;
  oldSerialNumber?: string;
  oldSerialImage?: string;
}

export interface MeterLineDetails {
  redLineVoltage?: string;
  redLineVoltageImage?: string;
  yellowLineVoltage?: string;
  yellowLineVoltageImage?: string;
  blueLineVoltage?: string;
  blueLineVoltageImage?: string;

  redLineCurrent?: string;
  redLineCurrentImage?: string;
  yellowLineCurrent?: string;
  yellowLineCurrentImage?: string;
  blueLineCurrent?: string;
  blueLineCurrentImage?: string;
  redLinePowerFactor?: string;
  yellowLinePowerFactor?: string;
  blueLinePowerFactor?: string;
}

export interface SimSwapTenant {
  tenantName?: string;
  tenantCtCapacities?: string[];
  meterPhoto?: string;
  ctPhasePhotos?: string[];
}

export interface AssignedTenantOnSiteDetails {
  tenantName?: string;
  redLinePowerFactor?: string;
  yellowLinePowerFactor?: string;
  blueLinePowerFactor?: string;
  smartMeterDetails?: MeterLineDetails;
  multiMeterDetails?: MeterLineDetails;
  itocDetails?: MeterLineDetails;
}

export type SimSwapSiteType = "green_field" | "roof_top";

export interface StatusFlag {
  done: boolean;
  at?: string;
}

export interface AssignedStatus extends StatusFlag {
  assignedTo?: string;
  assignedBy?: string;
}

export interface ReviewedStatus extends StatusFlag {
  reviewedBy?: string;
  // Optional reviewer notes captured at approval time.
  remarks?: string;
}

export interface SiteStatus {
  created: StatusFlag;
  assigned: AssignedStatus;
  processing: StatusFlag;
  completed: StatusFlag;
  reviewed: ReviewedStatus;
}

export interface Site {
  _id: string;

  siteName: string;
  tawalId: string;
  region: string;
  siteCity: string;
  tcnNumber: string;
  // null/missing on sites created before programs existed
  projectProgram?: ProjectProgram | null;
  rmsScope: RmsScope;
  itemCode?: string;
  assignedToEmail?: string;

  numberOfRms: number;
  numberOfExpanders: number;
  numberOfSims: number;

  hasSmartLock: boolean;
  numberOfFenceLocks: number;
  numberOfShelterLocks: number;
  numberOfOdus: number;

  hasSmartMeter: boolean;
  numberOfTenants: number;
  numberOfSmartMeters: number;
  numberOfCtSplits: number;
  numberOfSilboGateways: number;
  numberOfCameras: number;
  numberOfHardDisks: number;
  numberOfNvr: number;
  simSwapComments?: string;
  simSwapPairs?: SimSwapPair[];
  simSwapSiteType?: SimSwapSiteType;
  simSwapLatitude?: number | null;
  simSwapLongitude?: number | null;
  simSwapTenants?: SimSwapTenant[];
  assignedTenantsOnSIteDetails?: AssignedTenantOnSiteDetails[];
  simSwapCtMainPhoto?: string;
  simSwapMeterPhoto?: string;
  smartMeterMainPhoto?: string;

  status: SiteStatus;

  rmsUnits: ImagedSerialTag[];
  expanderUnits: ImagedSerialTag[];
  simCards: ImagedSerialTag[];
  fenceLockUnits: ImagedSerialTag[];
  oduUnits: ImagedSerialTag[];
  smartMeterUnits: ImagedSerialTag[];
  ctSplitUnits: ImagedSerialTag[];
  silboGatewayUnits: ImagedSerialTag[];
  cctvCameraUnits: ImagedSerialTag[];
  hardDiskUnits: ImagedSerialTag[];
  nvrUnits: ImagedSerialTag[];

  // CCTV Site Installation Images
  cctvNvrPhoto?: string;
  cctvNvrMainBoxPhoto?: string;
  cctvCameraPhoto?: string;
  cctvHardDiskPhoto?: string;
  cctvCameraPhotos?: string[];
  cctvHardDiskPhotos?: string[];
  cctvFullSitePhoto?: string;
  otherSitePhotos?: string[];

  // Technician-entered material counts (separate from admin-set top-level counts)
  materials?: SiteMaterialsPayload;

  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Shape sent to POST/PATCH /sites — counts only, no unit arrays.
export interface SiteCreatePayload {
  siteName: string;
  tawalId: string;
  region: string;
  siteCity: string;
  tcnNumber: string;
  projectProgram?: ProjectProgram;
  rmsScope: RmsScope;
  itemCode?: string;
  assignedToEmail?: string;
  numberOfRms?: number;
  numberOfExpanders?: number;
  numberOfSims?: number;
  hasSmartLock?: boolean;
  numberOfFenceLocks?: number;
  numberOfOdus?: number;
  hasSmartMeter?: boolean;
  numberOfTenants?: number;
  simSwapComments?: string;
  simSwapNewSerialNumber?: string;
  simSwapNewSerialImage?: string;
  simSwapOldSerialNumber?: string;
  simSwapOldSerialImage?: string;
  simSwapSiteType?: SimSwapSiteType;
  simSwapLatitude?: number | null;
  simSwapLongitude?: number | null;
  numberOfSmartMeters?: number;
  numberOfCameras?: number;
  numberOfHardDisks?: number;
  numberOfNvr?: number;
}

export type SiteUpdatePayload = Partial<SiteCreatePayload>;

export interface SiteMaterialsPayload {
  numberOfRms?: number;
  numberOfExpanders?: number;
  numberOfSims?: number;
  numberOfFenceLocks?: number;
  numberOfShelterLocks?: number;
  numberOfOdus?: number;
  numberOfSmartMeters?: number;
  numberOfCtSplits?: number;
  numberOfSilboGateways?: number;
  numberOfCameras?: number;
  numberOfHardDisks?: number;
  numberOfNvr?: number;
}

// Shape sent to PATCH /sites/:id/draft and /sites/:id/submit.
export interface SiteUnitsPayload {
  rmsUnits?: ImagedSerialTag[];
  expanderUnits?: ImagedSerialTag[];
  simCards?: ImagedSerialTag[];
  fenceLockUnits?: ImagedSerialTag[];
  oduUnits?: ImagedSerialTag[];
  smartMeterUnits?: ImagedSerialTag[];
  ctSplitUnits?: ImagedSerialTag[];
  silboGatewayUnits?: ImagedSerialTag[];
  cctvCameraUnits?: ImagedSerialTag[];
  hardDiskUnits?: ImagedSerialTag[];
  nvrUnits?: ImagedSerialTag[];
  simSwapComments?: string;
  simSwapPairs?: SimSwapPair[];
  simSwapSiteType?: SimSwapSiteType;
  simSwapLatitude?: number | null;
  simSwapLongitude?: number | null;
  simSwapTenants?: SimSwapTenant[];
  assignedTenantsOnSIteDetails?: AssignedTenantOnSiteDetails[];
  simSwapCtMainPhoto?: string;
  simSwapMeterPhoto?: string;
  smartMeterMainPhoto?: string;
  // CCTV Site Installation Images
  cctvNvrPhoto?: string;
  cctvNvrMainBoxPhoto?: string;
  cctvCameraPhoto?: string;
  cctvHardDiskPhoto?: string;
  cctvCameraPhotos?: string[];
  cctvHardDiskPhotos?: string[];
  cctvFullSitePhoto?: string;
  otherSitePhotos?: string[];
  // Materials (nested object for material counts)
  materials?: SiteMaterialsPayload;
  // Counts (kept for backward compatibility)
  numberOfTenants?: number;
  numberOfRms?: number;
  numberOfExpanders?: number;
  numberOfSims?: number;
  numberOfFenceLocks?: number;
  numberOfShelterLocks?: number;
  numberOfOdus?: number;
  numberOfSmartMeters?: number;
  numberOfCtSplits?: number;
  numberOfSilboGateways?: number;
  numberOfCameras?: number;
  numberOfHardDisks?: number;
  numberOfNvr?: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export interface MessageResponse {
  message: string;
}

export interface DeleteResponse {
  deleted: boolean;
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isApproved: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  role: Role;
  isApproved?: boolean;
}

export type UpdateUserPayload = Partial<CreateUserPayload>;

export interface ReportFilters {
  region?: string;
  projectProgram?: ProjectProgram;
  rmsScope?: RmsScope;
  status?: SiteStatusFilter;
  from?: string;
  to?: string;
}

// ── SIM & RMS Serial inventory ───────────────────────────────────────────────

export interface SimSerial {
  _id: string;
  serialNumber: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RmsSerial {
  _id: string;
  serialNumber: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BulkSerialResult {
  created: number;
  skipped: number;
  failed: Array<{ serial: string; reason: string }>;
}

export interface BulkDeleteResult {
  deleted: number;
}
