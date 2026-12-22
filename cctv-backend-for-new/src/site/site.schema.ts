import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, SchemaTypes, Types } from 'mongoose';

// ────────────────────────────────────────────────────────────────────────────
// Enums
// ────────────────────────────────────────────────────────────────────────────

export enum RmsScope {
  RMS = 'RMS',
  SMART_LOCK = 'SMART_LOCK',
  SMART_METER = 'SMART_METER',
  RMS_SERVICE = 'RMS_SERVICE',
  SIM_SWAP = 'SIM_SWAP',
  CCTV = 'CCTV',
  LEGACY_POO_METER = 'LEGACY_POO_METER',
  COLLOCATION_METER = 'COLLOCATION_METER',
}

// The program a site belongs to. Picked before the project scope when a site
// is created. Older sites created before this field existed have none.
export enum ProjectProgram {
  COLLOCATION = 'COLLOCATION',
  LEGACY = 'LEGACY',
  CONSOLIDATION = 'CONSOLIDATION',
}

export const ALL_PROJECT_PROGRAMS: ProjectProgram[] = [
  ProjectProgram.COLLOCATION,
  ProjectProgram.LEGACY,
  ProjectProgram.CONSOLIDATION,
];

export const ALL_RMS_SCOPES: RmsScope[] = [
  RmsScope.RMS,
  RmsScope.SMART_LOCK,
  RmsScope.SMART_METER,
  RmsScope.RMS_SERVICE,
  RmsScope.SIM_SWAP,
  RmsScope.CCTV,
  RmsScope.LEGACY_POO_METER,
  RmsScope.COLLOCATION_METER,
];

// ────────────────────────────────────────────────────────────────────────────
// Reusable nested schema: per-unit serial + tag with imagery (base64 strings)
// ────────────────────────────────────────────────────────────────────────────

@Schema({ _id: false })
export class MaterialCounts {
  @Prop({ type: Number, default: 0, min: 0 }) numberOfRms?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfExpanders?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSims?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfFenceLocks?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfShelterLocks?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfOdus?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSmartMeters?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfCtSplits?: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSilboGateways?: number;
}
export const MaterialCountsSchema =
  SchemaFactory.createForClass(MaterialCounts);

@Schema({ _id: false })
export class ImagedSerialTag {
  @Prop() serialNumber?: string;
  @Prop() serialImage?: string;
  @Prop() tagNumber?: string;
  @Prop() tagImage?: string;
}
export const ImagedSerialTagSchema =
  SchemaFactory.createForClass(ImagedSerialTag);

@Schema({ _id: false })
export class MeterLineDetails {
  @Prop({ type: String, default: '' }) redLineVoltage?: string;
  @Prop({ type: String, default: '' }) redLineVoltageImage?: string;
  @Prop({ type: String, default: '' }) yellowLineVoltage?: string;
  @Prop({ type: String, default: '' }) yellowLineVoltageImage?: string;
  @Prop({ type: String, default: '' }) blueLineVoltage?: string;
  @Prop({ type: String, default: '' }) blueLineVoltageImage?: string;

  @Prop({ type: String, default: '' }) redLineCurrent?: string;
  @Prop({ type: String, default: '' }) redLineCurrentImage?: string;
  @Prop({ type: String, default: '' }) yellowLineCurrent?: string;
  @Prop({ type: String, default: '' }) yellowLineCurrentImage?: string;
  @Prop({ type: String, default: '' }) blueLineCurrent?: string;
  @Prop({ type: String, default: '' }) blueLineCurrentImage?: string;

  @Prop({ type: String, default: '' }) redLinePowerFactor?: string;
  @Prop({ type: String, default: '' }) yellowLinePowerFactor?: string;
  @Prop({ type: String, default: '' }) blueLinePowerFactor?: string;
}
export const MeterLineDetailsSchema =
  SchemaFactory.createForClass(MeterLineDetails);

@Schema({ _id: false })
export class AssignedTenantOnSiteDetails {
  @Prop({ type: String, default: '' }) tenantName?: string;
  @Prop({ type: String, default: '' }) redLinePowerFactor?: string;
  @Prop({ type: String, default: '' }) yellowLinePowerFactor?: string;
  @Prop({ type: String, default: '' }) blueLinePowerFactor?: string;
  @Prop({ type: MeterLineDetailsSchema, default: () => ({}) })
  smartMeterDetails?: MeterLineDetails;
  @Prop({ type: MeterLineDetailsSchema, default: () => ({}) })
  multiMeterDetails?: MeterLineDetails;
  @Prop({ type: MeterLineDetailsSchema, default: () => ({}) })
  itocDetails?: MeterLineDetails;
}
export const AssignedTenantOnSiteDetailsSchema = SchemaFactory.createForClass(
  AssignedTenantOnSiteDetails,
);

// ────────────────────────────────────────────────────────────────────────────
// Status sub-documents: 5 milestones with timestamps and (where relevant) actors
// ────────────────────────────────────────────────────────────────────────────

@Schema({ _id: false })
export class StatusCreated {
  @Prop({ default: true }) done: boolean;
  @Prop({ default: () => new Date() }) at: Date;
}
export const StatusCreatedSchema = SchemaFactory.createForClass(StatusCreated);

@Schema({ _id: false })
export class StatusAssigned {
  @Prop({ default: false }) done: boolean;
  @Prop({ type: Date }) at?: Date;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  assignedTo?: Types.ObjectId;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  assignedBy?: Types.ObjectId;
}
export const StatusAssignedSchema =
  SchemaFactory.createForClass(StatusAssigned);

@Schema({ _id: false })
export class StatusProcessing {
  @Prop({ default: false }) done: boolean;
  @Prop({ type: Date }) at?: Date;
}
export const StatusProcessingSchema =
  SchemaFactory.createForClass(StatusProcessing);

@Schema({ _id: false })
export class StatusCompleted {
  @Prop({ default: false }) done: boolean;
  @Prop({ type: Date }) at?: Date;
}
export const StatusCompletedSchema =
  SchemaFactory.createForClass(StatusCompleted);

@Schema({ _id: false })
export class StatusReviewed {
  @Prop({ default: false }) done: boolean;
  @Prop({ type: Date }) at?: Date;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;
  // Optional free-text notes captured when the manager/admin approved the
  // site. Persisted alongside the milestone so historic context survives.
  @Prop({ type: String, default: '' }) remarks?: string;
}
export const StatusReviewedSchema =
  SchemaFactory.createForClass(StatusReviewed);

@Schema({ _id: false })
export class SiteStatus {
  @Prop({
    type: StatusCreatedSchema,
    default: () => ({ done: true, at: new Date() }),
  })
  created: StatusCreated;

  @Prop({ type: StatusAssignedSchema, default: () => ({ done: false }) })
  assigned: StatusAssigned;

  @Prop({ type: StatusProcessingSchema, default: () => ({ done: false }) })
  processing: StatusProcessing;

  @Prop({ type: StatusCompletedSchema, default: () => ({ done: false }) })
  completed: StatusCompleted;

  @Prop({ type: StatusReviewedSchema, default: () => ({ done: false }) })
  reviewed: StatusReviewed;
}
export const SiteStatusSchema = SchemaFactory.createForClass(SiteStatus);

// ────────────────────────────────────────────────────────────────────────────
// Site
// ────────────────────────────────────────────────────────────────────────────

export type SiteDocument = Site & Document;

@Schema({ timestamps: true })
export class Site {
  // ── Top-level identity (admin-supplied) ────────────────────────────────
  @Prop({ required: true, trim: true })
  siteName: string;

  @Prop({ required: true, unique: true, trim: true })
  tawalId: string;

  // Free-text region — admin/manager types whatever name fits.
  @Prop({ required: true, trim: true })
  region: string;

  @Prop({ required: true, trim: true })
  siteCity: string;

  @Prop({ required: true, trim: true })
  tcnNumber: string;

  @Prop({ type: String, enum: [...ALL_PROJECT_PROGRAMS, null], default: null })
  projectProgram?: ProjectProgram | null;

  @Prop({ required: true, enum: RmsScope })
  rmsScope: RmsScope;

  // Item code — free-text code shown for any selected scope.
  @Prop({ type: String, default: '' })
  itemCode?: string;

  // Assigned user/technician email
  @Prop({ type: String, default: '' })
  assignedToEmail?: string;

  // ── Scope-specific counts (admin-supplied; see service for validation) ─
  @Prop({ type: Number, default: 0, min: 0 }) numberOfRms: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfExpanders: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSims: number;

  @Prop({ type: Boolean, default: false }) hasSmartLock: boolean;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfFenceLocks: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfShelterLocks: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfOdus: number;

  @Prop({ type: Boolean, default: false }) hasSmartMeter: boolean;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfTenants: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSmartMeters: number; // computed
  @Prop({ type: Number, default: 0, min: 0 }) numberOfCtSplits: number; // computed
  @Prop({ type: Number, default: 0, min: 0 }) numberOfSilboGateways: number; // computed

  // ── CCTV specific count ───────────────────────────────────────────────
  @Prop({ type: Number, default: 0, min: 0 }) numberOfCameras: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfHardDisks: number;
  @Prop({ type: Number, default: 0, min: 0 }) numberOfNvr: number;

  // ── Status milestones ──────────────────────────────────────────────────
  @Prop({ type: SiteStatusSchema, default: () => ({}) })
  status: SiteStatus;

  // ── Technician unit arrays (filled after assignment) ───────────────────
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  rmsUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  expanderUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  simCards: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  fenceLockUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  oduUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  smartMeterUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  ctSplitUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  silboGatewayUnits: ImagedSerialTag[];

  // ── CCTV unit arrays (filled after assignment) ─────────────────────────
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  cctvCameraUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  hardDiskUnits: ImagedSerialTag[];
  @Prop({ type: [ImagedSerialTagSchema], default: [] })
  nvrUnits: ImagedSerialTag[];

  // ── CCTV Site Installation Images ─────────────────────────────────────
  @Prop({ type: String, default: '' }) cctvNvrPhoto?: string;
  @Prop({ type: String, default: '' }) cctvNvrMainBoxPhoto?: string;
  @Prop({ type: String, default: '' }) cctvCameraPhoto?: string;
  @Prop({ type: String, default: '' }) cctvHardDiskPhoto?: string;
  @Prop({ type: [String], default: [] }) cctvCameraPhotos?: string[];
  @Prop({ type: [String], default: [] }) cctvHardDiskPhotos?: string[];
  @Prop({ type: String, default: '' }) cctvFullSitePhoto?: string;

  // ── Dynamic Other Site Photos ──────────────────────────────────────────
  @Prop({ type: [String], default: [] }) otherSitePhotos?: string[];

  // ── SIM_SWAP specific fields ───────────────────────────────────────────
  @Prop({ type: String, default: '' }) simSwapComments?: string;
  @Prop({
    type: [
      {
        newSerialNumber: { type: String, default: '' },
        newSerialImage: { type: String, default: '' },
        oldSerialNumber: { type: String, default: '' },
        oldSerialImage: { type: String, default: '' },
      },
    ],
    default: [],
  })
  simSwapPairs?: Array<{
    newSerialNumber?: string;
    newSerialImage?: string;
    oldSerialNumber?: string;
    oldSerialImage?: string;
  }>;
  @Prop({ type: String, default: '' }) simSwapSiteType?: string;
  @Prop({ type: Number, default: null }) simSwapLatitude?: number | null;
  @Prop({ type: Number, default: null }) simSwapLongitude?: number | null;
  @Prop({ type: String, default: '' }) simSwapCtMainPhoto?: string;
  @Prop({ type: String, default: '' }) simSwapMeterPhoto?: string;
  @Prop({ type: String, default: '' }) smartMeterMainPhoto?: string;
  @Prop({
    type: [
      {
        tenantName: { type: String, default: '' },
        tenantCtCapacities: { type: [String], default: [] },
        meterPhoto: { type: String, default: '' },
        ctPhasePhotos: { type: [String], default: [] },
      },
    ],
    default: [],
  })
  simSwapTenants?: Array<{
    tenantName?: string;
    tenantCtCapacities?: string[];
    meterPhoto?: string;
    ctPhasePhotos?: string[];
  }>;

  // ── Assigned Tenants on Site (Smart Meter / Multi Meter / ITOC details) ──
  @Prop({
    type: [AssignedTenantOnSiteDetailsSchema],
    default: [],
  })
  assignedTenantsOnSIteDetails?: AssignedTenantOnSiteDetails[];

  // ── Technician material counts (separate from admin-set counts) ────────
  @Prop({ type: MaterialCountsSchema, default: () => ({}) })
  materials?: MaterialCounts;

  // ── Audit ──────────────────────────────────────────────────────────────
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}

export const SiteSchema = SchemaFactory.createForClass(Site);
SiteSchema.index({ createdAt: -1 });
SiteSchema.index({ 'status.assigned.assignedTo': 1, createdAt: -1 });
SiteSchema.index({ region: 1, siteCity: 1, rmsScope: 1, createdAt: -1 });
SiteSchema.index({ projectProgram: 1, createdAt: -1 });
SiteSchema.index({ siteName: 1 });
SiteSchema.index({ tcnNumber: 1 });
SiteSchema.index({ siteCity: 1 });
SiteSchema.index({ 'simSwapPairs.newSerialNumber': 1 });
SiteSchema.index({ 'simSwapPairs.oldSerialNumber': 1 });
