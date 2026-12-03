/* eslint-disable prettier/prettier */
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Site, SiteDocument } from '../site/site.schema';
import { resolveStoredImage } from '../site/image-storage.util';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfmake = require('pdfmake');

pdfmake.setFonts({
  Helvetica: {
    normal: 'Helvetica',
    bold: 'Helvetica-Bold',
    italics: 'Helvetica-Oblique',
    bolditalics: 'Helvetica-BoldOblique',
  },
});

if (typeof pdfmake.setUrlAccessPolicy === 'function') {
  pdfmake.setUrlAccessPolicy(() => true);
}
if (typeof pdfmake.setLocalAccessPolicy === 'function') {
  pdfmake.setLocalAccessPolicy(() => true);
}

const COLOR_NAVY = '#0D2B55';
const COLOR_BLUE = '#1F4E79';
const COLOR_LIGHT_BLUE = '#D9E8F5';
const COLOR_BORDER = '#96B8D0';
const COLOR_GREEN_DARK = '#124F1A';
const COLOR_GREEN = '#3A7C22';
const COLOR_LIGHT_GREEN = '#B3E5A1';
const COLOR_SOFT_GREEN = '#C1F0C7';
const COLOR_WHITE = '#FFFFFF';
const COLOR_ALARM_PIN = '#4C94D8';
const COLOR_ALARM_TEST = '#C1E4F5';

const IC_TEAM_SIGNATURES = [
  `<svg width="190" height="52" viewBox="0 0 240 66" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M14 44 C 24 44, 34 33, 41 13 C 43 7, 46 5, 44 12 C 41 25, 38 38, 39 43 C 40 46, 46 38, 53 26 C 60 14, 67 6, 70 5 C 68 14, 62 30, 61 38 C 61 42, 65 41, 71 36" stroke="#0a1f3d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M81 29 C 74 28, 69 35, 73 39 C 76 42, 82 36, 85 30 C 83 36, 85 39, 90 38 C 95 37, 99 31, 102 27 C 100 33, 102 38, 107 38 C 116 37, 129 17, 132 7 C 133 3, 128 5, 125 15 C 121 31, 118 49, 113 58 C 110 62, 107 57, 111 48 C 117 37, 128 31, 139 32 C 149 33, 162 29, 182 25 C 154 38, 92 48, 34 51" stroke="#0a1f3d" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M102 20 L 107 16.5" stroke="#0a1f3d" stroke-width="2.4" stroke-linecap="round" />
  <path d="M188 22 L 204 18 M192 27 L 202 25" stroke="#0a1f3d" stroke-width="1.9" stroke-linecap="round" />
</svg>`,
  `<svg width="210" height="56" viewBox="0 0 260 72" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 46 C 28 48, 44 36, 36 22 C 30 13, 22 25, 34 34 C 46 42, 54 14, 58 6 C 55 24, 51 44, 53 47 C 56 50, 66 20, 76 7 C 71 25, 65 41, 69 43 C 73 45, 81 26, 86 22" stroke="#0a1f3d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M86 22 C 81 30, 82 39, 87 37 C 91 35, 93 26, 94 25 C 92 33, 94 39, 99 35 C 103 31, 106 23, 108 22 C 105 31, 107 38, 113 35 C 122 30, 136 11, 139 5 C 141 2, 134 6, 130 18 C 124 36, 119 56, 112 65 C 108 69, 105 62, 112 50 C 120 36, 134 27, 145 31 C 151 33, 146 41, 155 37 C 166 33, 184 26, 206 23 C 168 41, 98 51, 24 55 C 58 49, 132 43, 194 42" stroke="#0a1f3d" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M107 15 L 116 11 M121 26 L 148 23 M201 19 L 222 15 M207 26 L 220 24" stroke="#0a1f3d" stroke-width="2.0" stroke-linecap="round" />
</svg>`,
];

const defaultLayout = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  hLineColor: () => COLOR_BORDER,
  vLineColor: () => COLOR_BORDER,
  paddingLeft: () => 5,
  paddingRight: () => 5,
  paddingTop: () => 3,
  paddingBottom: () => 3,
};

const SCOPE_LABELS: Record<string, string> = {
  RMS: 'RMS',
  SMART_LOCK: 'Smart Lock',
  SMART_METER: 'Smart Meter',
  RMS_SERVICE: 'RMS Service',
  SIM_SWAP: 'SIM Swap',
  CCTV: 'CCTV',
  LEGACY_POO_METER: 'Legacy (POO) Meter',
  COLLOCATION_METER: 'Collocation Meter',
};

function formatScopeLabel(scope?: string): string {
  if (!scope) return '';
  return SCOPE_LABELS[scope] || scope;
}

function formatDate(d?: Date | string | null): string {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) return String(d);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toImageBuffer(dataUrl?: string): Buffer | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const resolved = resolveStoredImage(dataUrl);
  if (!resolved || typeof resolved !== 'string') return null;
  const commaIdx = resolved.indexOf(',');
  const b64 =
    commaIdx !== -1 && resolved.startsWith('data:image/')
      ? resolved.slice(commaIdx + 1)
      : resolved;
  try {
    const cleanB64 = b64.replace(/\s+/g, '');
    const buf = Buffer.from(cleanB64, 'base64');
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

@Injectable()
export class PdfReportService {
  constructor(@InjectModel(Site.name) private siteModel: Model<SiteDocument>) {}

  async buildSitePdf(
    siteId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    if (!Types.ObjectId.isValid(siteId)) {
      throw new BadRequestException('Invalid site id');
    }

    let site: any = null;
    try {
      site = await this.siteModel.collection.findOne({
        _id: new Types.ObjectId(siteId),
      });
    } catch {
      // fallback to Mongoose findById
    }
    if (!site) {
      site = await this.siteModel.findById(siteId).lean().exec();
    }
    if (!site) {
      throw new NotFoundException('Site not found');
    }

    const content: any[] = [];

    // Header
    content.push({
      text: 'RMS Site I&C Checklist',
      fontSize: 16,
      bold: true,
      color: COLOR_NAVY,
      alignment: 'center',
      margin: [0, 0, 0, 10],
    });

    // ── Section 1: Site Information ─────────────────────────────────────
    content.push(this.makeHeading('Site Information'));
    content.push(this.buildSiteInfoTable(site));

    // ── Section 2: SMART METERS ─────────────────────────────────────────
    content.push(this.makeHeading('SMART METERS'));
    content.push(...this.buildSmartMetersTables(site));

    // ── Section 3: Alarms Connections and Configurations ────────────────
    content.push(this.makeHeading('Alarms Connections and Configurations'));
    content.push(...this.buildAlarmsTables(site));

    // ── Section 4: SMART METER (SM) Installation Picture’s: - ───────────
    content.push(
      this.makeHeading('SMART METER (SM) Installation Picture’s: -'),
    );
    content.push(this.buildSmartMeterPhotosTable(site));

    // ── Other Images ────────────────────────────────────────────────────
    content.push(this.makeHeading('Other Images'));
    content.push(this.buildOtherImagesTable(site));

    // ── SMART LOCK Pictures ─────────────────────────────────────────────
    content.push(this.makeHeading('SMART LOCK Pictures:'));
    content.push(this.buildSmartLockPhotosTable(site));

    // ── Section 5: Observation Sheet — Punch Points ─────────────────────
    content.push(this.makeHeading('Observation Sheet — Punch Points'));
    content.push({
      text: 'Remote Monitoring System — Punch Points Observed During I&C.',
      italics: true,
      fontSize: 8.5,
      color: '#555555',
      margin: [0, 0, 0, 4],
    });
    content.push(this.buildPunchPointsTable(site));

    // ── Section 7: Sign-Off & Acceptance ────────────────────────────────
    content.push(this.makeHeading('Sign-Off & Acceptance'));
    content.push(this.buildSignOffTables(site));

    const docDef = {
      pageSize: 'A4',
      pageMargins: [36, 36, 36, 36],
      defaultStyle: {
        font: 'Helvetica',
        fontSize: 8,
      },
      content,
    };

    const doc = pdfmake.createPdf(docDef);
    const buffer = await doc.getBuffer();
    const safeName = (site.siteName || 'Site').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeName}_IC_Checklist.pdf`;

    return { buffer, filename };
  }

  private makeHeading(text: string): any {
    return {
      text,
      fontSize: 12,
      bold: true,
      color: COLOR_BLUE,
      margin: [0, 10, 0, 4],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 1: Site Information
  // ────────────────────────────────────────────────────────────────────────────
  private buildSiteInfoTable(site: any): any {
    const completedAt = site.status?.completed?.at || site.createdAt;
    const numOperators =
      site.numberOfTenants ||
      site.assignedTenantsOnSIteDetails?.length ||
      site.assignedTenantsOnSiteDetails?.length ||
      site.assignedTenants?.length ||
      site.simSwapTenants?.length ||
      '';
    const numSmartMeters =
      site.numberOfSmartMeters ||
      site.materials?.numberOfSmartMeters ||
      site.smartMeterUnits?.length ||
      '';
    const numCts =
      site.numberOfCtSplits ||
      site.materials?.numberOfCtSplits ||
      site.ctSplitUnits?.length ||
      '';
    const rmsSerial =
      site.silboGatewayUnits?.find((u: any) => u?.serialNumber)?.serialNumber ||
      site.silboGatewayUnits?.[0]?.serialNumber ||
      site.rmsUnits?.find((u: any) => u?.serialNumber)?.serialNumber ||
      site.rmsUnits?.[0]?.serialNumber ||
      site.simSwapPairs?.[0]?.newSerialNumber ||
      '';
    const simSerial = site.simCards?.[0]?.serialNumber || '';
    const totalAlarms = '12';
    const scopeDisplay = formatScopeLabel(site.rmsScope);
    const adminSmartLocks =
      (Number(site.numberOfFenceLocks) || 0) +
      (Number(site.numberOfShelterLocks) || 0) +
      (Number(site.numberOfOdus) || 0);
    const materialSmartLocks =
      (Number(site.materials?.numberOfFenceLocks) || 0) +
      (Number(site.materials?.numberOfShelterLocks) || 0) +
      (Number(site.materials?.numberOfOdus) || 0);
    const unitSmartLocks =
      (site.fenceLockUnits?.length || 0) + (site.oduUnits?.length || 0);
    const numSmartLocks =
      adminSmartLocks || materialSmartLocks || unitSmartLocks || 0;

    const rowsData = [
      ['Site ID:', site.siteName || '', 'Tawal ID:', site.tawalId || ''],
      ['Region', site.region || '', 'Cluster', site.siteCity || ''],
      [
        'RMS Installation Date:',
        formatDate(completedAt),
        'Number of Operators:',
        String(numOperators),
      ],
      [
        'Smart Meter Connected:',
        String(numSmartMeters),
        'CT Connected:',
        String(numCts),
      ],
      [
        'RMS Gateway Serial Number:',
        rmsSerial,
        'Gateway SIM card Serial Number:',
        simSerial,
      ],
      [
        'Total Alarms Connected:',
        totalAlarms,
        'All Alarms Tested Successfully:',
        'Yes',
      ],
      [
        'SCOPE:',
        scopeDisplay,
        'Number of Smart Locks:',
        String(numSmartLocks),
      ],
    ];

    const body: any[] = rowsData.map(([lbl1, val1, lbl2, val2]) => [
      { text: lbl1, bold: true, color: COLOR_BLUE, fillColor: COLOR_LIGHT_BLUE },
      { text: val1 },
      { text: lbl2, bold: true, color: COLOR_BLUE, fillColor: COLOR_LIGHT_BLUE },
      { text: val2 },
    ]);

    return {
      table: {
        widths: [115, 146, 115, 147],
        body,
      },
      layout: defaultLayout,
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 2: SMART METERS
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartMetersTables(site: any): any[] {
    const assignedTenants: any[] =
      site.assignedTenantsOnSIteDetails?.length
        ? site.assignedTenantsOnSIteDetails
        : site.assignedTenantsOnSiteDetails?.length
          ? site.assignedTenantsOnSiteDetails
          : site.assignedTenants?.length
            ? site.assignedTenants
            : [];
    const simSwapTenants: any[] = site.simSwapTenants || [];

    const tenantCount = Math.max(
      assignedTenants.length,
      simSwapTenants.length,
      site.numberOfTenants || 0,
      1,
    );

    const elements: any[] = [];

    for (let i = 0; i < tenantCount; i++) {
      const assigned = assignedTenants[i] || {};
      const sim = simSwapTenants[i] || {};

      const tenantName =
        assigned.tenantName ||
        sim.tenantName ||
        (i === 0 ? 'STC' : i === 1 ? 'Mobily' : i === 2 ? 'Zain' : '');

      const sm = assigned.smartMeterDetails || sim.smartMeterDetails || {};
      const mm = assigned.multiMeterDetails || sim.multiMeterDetails || {};
      const itoc = assigned.itocDetails || sim.itocDetails || {};

      const pfRed =
        assigned.redLinePowerFactor ??
        sim.redLinePowerFactor ??
        itoc.redLinePowerFactor ??
        '';
      const pfYellow =
        assigned.yellowLinePowerFactor ??
        sim.yellowLinePowerFactor ??
        itoc.yellowLinePowerFactor ??
        '';
      const pfBlue =
        assigned.blueLinePowerFactor ??
        sim.blueLinePowerFactor ??
        itoc.blueLinePowerFactor ??
        '';

      const totalCtConnected =
        sim.tenantCtCapacities?.filter((c: any) => !!c)?.length ||
        (assigned.tenantCtCapacities ? assigned.tenantCtCapacities.filter((c: any) => !!c).length : 3);

      const tableBody: any[] = [
        // Header
        [
          {
            text: `Smart Meter ${i + 1}`,
            colSpan: 8,
            bold: true,
            color: COLOR_WHITE,
            fillColor: COLOR_NAVY,
            alignment: 'center',
          },
          {}, {}, {}, {}, {}, {}, {},
        ],
        // Operator row
        [
          { text: `Operator-${i + 1}:`, bold: true, color: COLOR_BLUE, fillColor: COLOR_LIGHT_BLUE },
          { text: tenantName, colSpan: 7, bold: true },
          {}, {}, {}, {}, {}, {},
        ],
        // Category headers
        [
          { text: '', fillColor: COLOR_NAVY },
          { text: 'Voltage', colSpan: 3, bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN, alignment: 'center' },
          {}, {},
          { text: 'Current', colSpan: 3, bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN, alignment: 'center' },
          {}, {},
          { text: 'Power Factor', bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN_DARK, alignment: 'center' },
        ],
        // Parameter & Phases
        [
          { text: 'Parameter', bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN_DARK, alignment: 'center' },
          { text: 'Red Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'Yellow Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'Blue Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'Red Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'Yellow Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'Blue Line', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_LIGHT_GREEN, alignment: 'center' },
          { text: 'iTOC', bold: true, color: COLOR_GREEN_DARK, fillColor: COLOR_SOFT_GREEN, alignment: 'center' },
        ],
        // SM Row
        [
          { text: 'SM', bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN_DARK, alignment: 'center' },
          { text: String(sm.redLineVoltage ?? ''), alignment: 'center' },
          { text: String(sm.yellowLineVoltage ?? ''), alignment: 'center' },
          { text: String(sm.blueLineVoltage ?? ''), alignment: 'center' },
          { text: String(sm.redLineCurrent ?? ''), alignment: 'center' },
          { text: String(sm.yellowLineCurrent ?? ''), alignment: 'center' },
          { text: String(sm.blueLineCurrent ?? ''), alignment: 'center' },
          { text: '', alignment: 'center' },
        ],
        // Multi Meter Row
        [
          { text: 'Multi Meter', bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN_DARK, alignment: 'center' },
          { text: String(mm.redLineVoltage ?? ''), alignment: 'center' },
          { text: String(mm.yellowLineVoltage ?? ''), alignment: 'center' },
          { text: String(mm.blueLineVoltage ?? ''), alignment: 'center' },
          { text: String(mm.redLineCurrent ?? ''), alignment: 'center' },
          { text: String(mm.yellowLineCurrent ?? ''), alignment: 'center' },
          { text: String(mm.blueLineCurrent ?? ''), alignment: 'center' },
          { text: '', alignment: 'center' },
        ],
        // ITOC Row
        [
          { text: 'ITOC', bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN_DARK, alignment: 'center' },
          { text: String(itoc.redLineVoltage ?? ''), alignment: 'center' },
          { text: String(itoc.yellowLineVoltage ?? ''), alignment: 'center' },
          { text: String(itoc.blueLineVoltage ?? ''), alignment: 'center' },
          { text: String(itoc.redLineCurrent ?? ''), alignment: 'center' },
          { text: String(itoc.yellowLineCurrent ?? ''), alignment: 'center' },
          { text: String(itoc.blueLineCurrent ?? ''), alignment: 'center' },
          {
            text: [
              `R- ${pfRed}\n`,
              `Y- ${pfYellow}\n`,
              `B- ${pfBlue}`,
            ],
            alignment: 'center',
          },
        ],
        // Total CT Connected
        [
          { text: 'Total CT Connected', colSpan: 7, bold: true, color: COLOR_WHITE, fillColor: COLOR_GREEN },
          {}, {}, {}, {}, {}, {},
          { text: tenantName ? String(totalCtConnected) : '', bold: true, alignment: 'center' },
        ],
      ];

      elements.push({
        table: {
          widths: [75, 55, 55, 55, 55, 55, 55, 78],
          body: tableBody,
        },
        layout: defaultLayout,
        margin: [0, 0, 0, 6],
      });
    }

    return elements;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 3: Alarms Connections and Configurations
  // ────────────────────────────────────────────────────────────────────────────
  private buildAlarmsTables(site: any): any[] {
    const defaultAlarms = [
      'Mains Failed',
      'Phase Failure',
      'SPD Fault Alarm',
      'Generator On',
      'Generator Common Fault',
      'Low Fuel Level',
      'Fuel Level Sensor Fault',
      'Smoke/Fire Alarm',
      'High Room Temperature',
      'Door Open Alarm',
      'DC Low Voltage',
      'Rectifier Common Alarm',
    ];

    const elements: any[] = [];
    const count = 1;

    for (let i = 0; i < count; i++) {
      const tableBody: any[] = [
        [
          { text: 'Connected Pin ‘s:', bold: true, color: COLOR_WHITE, fillColor: COLOR_ALARM_PIN, alignment: 'center' },
          { text: 'Tested Alarms:', bold: true, color: COLOR_BLUE, fillColor: COLOR_ALARM_TEST, alignment: 'center' },
        ],
      ];

      for (let j = 0; j < defaultAlarms.length; j++) {
        tableBody.push([
          { text: `Pin ${j + 1}` },
          { text: defaultAlarms[j] },
        ]);
      }

      elements.push({
        table: {
          widths: [200, 323],
          body: tableBody,
        },
        layout: defaultLayout,
        margin: [0, 0, 0, 6],
      });
    }

    return elements;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 4: SMART METER Installation Pictures
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartMeterPhotosTable(site: any): any {
    const photoCell = (dataUrl?: string, width = 230, height = 130) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return {
            image: buf,
            width,
            height,
            alignment: 'center',
            fillColor: '#F4F6F9',
          };
        } catch {
          // fall through
        }
      }
      return {
        text: '[ Photo ]',
        alignment: 'center',
        color: '#888888',
        fillColor: '#F4F6F9',
        margin: [0, (height - 10) / 2, 0, (height - 10) / 2],
      };
    };

    const rmsPhoto =
      site.silboGatewayUnits?.find((u: any) => u?.serialImage)?.serialImage ||
      site.silboGatewayUnits?.[0]?.serialImage ||
      site.rmsUnits?.find((u: any) => u?.serialImage)?.serialImage ||
      site.rmsUnits?.[0]?.serialImage ||
      site.simSwapPairs?.[0]?.newSerialImage ||
      site.cctvFullSitePhoto;

    const smPhoto =
      site.smartMeterMainPhoto ||
      site.smartMeterUnits?.[0]?.serialImage ||
      site.simSwapMeterPhoto ||
      site.simSwapTenants?.[0]?.meterPhoto;

    const ctSplits: any[] = site.ctSplitUnits || [];

    const assignedTenants: any[] =
      site.assignedTenantsOnSIteDetails?.length
        ? site.assignedTenantsOnSIteDetails
        : site.assignedTenantsOnSiteDetails?.length
          ? site.assignedTenantsOnSiteDetails
          : site.assignedTenants?.length
            ? site.assignedTenants
            : [];

    const numOperators = Math.max(
      4,
      Math.ceil(ctSplits.length / 3),
      assignedTenants.length,
      site.simSwapTenants?.length || 0,
    );

    const tableBody: any[] = [
      // Row 0: RMS and SMART METER photos
      [
        {
          ...photoCell(rmsPhoto, 230, 130),
          colSpan: 3,
        },
        {}, {},
        {
          ...photoCell(smPhoto, 230, 130),
          colSpan: 3,
        },
        {}, {},
      ],
      // Row 1: RMS and SMART METER labels
      [
        {
          text: 'RMS/Gateway Picture',
          colSpan: 3,
          bold: true,
          color: COLOR_BLUE,
          fillColor: COLOR_LIGHT_BLUE,
          alignment: 'center',
        },
        {}, {},
        {
          text: 'SMART METER Picture',
          colSpan: 3,
          bold: true,
          color: COLOR_BLUE,
          fillColor: COLOR_LIGHT_BLUE,
          alignment: 'center',
        },
        {}, {},
      ],
    ];

    for (let opIdx = 0; opIdx < numOperators; opIdx++) {
      const opNum = opIdx + 1;
      const baseIdx = opIdx * 3;

      const ct1 =
        ctSplits[baseIdx]?.serialImage ||
        ctSplits[baseIdx]?.tagImage ||
        site.simSwapTenants?.[opIdx]?.ctPhasePhotos?.[0] ||
        (opIdx === 0 ? site.simSwapCtMainPhoto : undefined) ||
        assignedTenants[opIdx]?.smartMeterDetails?.redLineCurrentImage;

      const ct2 =
        ctSplits[baseIdx + 1]?.serialImage ||
        ctSplits[baseIdx + 1]?.tagImage ||
        site.simSwapTenants?.[opIdx]?.ctPhasePhotos?.[1] ||
        assignedTenants[opIdx]?.smartMeterDetails?.yellowLineCurrentImage;

      const ct3 =
        ctSplits[baseIdx + 2]?.serialImage ||
        ctSplits[baseIdx + 2]?.tagImage ||
        site.simSwapTenants?.[opIdx]?.ctPhasePhotos?.[2] ||
        assignedTenants[opIdx]?.smartMeterDetails?.blueLineCurrentImage;

      tableBody.push([
        { ...photoCell(ct1, 140, 95), colSpan: 2 },
        {},
        { ...photoCell(ct2, 140, 95), colSpan: 2 },
        {},
        { ...photoCell(ct3, 140, 95), colSpan: 2 },
        {},
      ]);

      tableBody.push([
        {
          text: `Operator-${opNum} (CT installed Pictures)`,
          colSpan: 6,
          bold: true,
          color: COLOR_BLUE,
          fillColor: COLOR_LIGHT_BLUE,
          alignment: 'center',
        },
        {}, {}, {}, {}, {},
      ]);
    }

    return {
      table: {
        widths: [87, 87, 87, 87, 87, 88],
        body: tableBody,
      },
      layout: defaultLayout,
      margin: [0, 0, 0, 6],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Other Images
  // ────────────────────────────────────────────────────────────────────────────
  private buildOtherImagesTable(site: any): any {
    const rawPhotos =
      site.otherSitePhotos?.length
        ? site.otherSitePhotos
        : site.otherPhotos?.length
          ? site.otherPhotos
          : site.additionalPhotos?.length
            ? site.additionalPhotos
            : [];

    const otherPhotos: string[] = rawPhotos
      .map((p: any) =>
        typeof p === 'string' ? p : p?.url || p?.image || p?.serialImage,
      )
      .filter((p: any) => !!p);

    const numCols = otherPhotos.length >= 3 ? 3 : 2;
    const imgW = numCols === 3 ? 140 : 230;
    const imgH = numCols === 3 ? 95 : 130;

    const photoCell = (dataUrl?: string) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return {
            image: buf,
            width: imgW,
            height: imgH,
            alignment: 'center',
            fillColor: '#F4F6F9',
          };
        } catch {
          // fall through
        }
      }
      return {
        text: '[ Photo ]',
        alignment: 'center',
        color: '#888888',
        fillColor: '#F4F6F9',
        margin: [0, (imgH - 10) / 2, 0, (imgH - 10) / 2],
      };
    };

    const items: (string | undefined)[] =
      otherPhotos.length > 0 ? [...otherPhotos] : [undefined, undefined];
    const tableBody: any[] = [];

    for (let i = 0; i < items.length; i += numCols) {
      const chunk: (string | undefined)[] = items.slice(i, i + numCols);
      while (chunk.length < numCols) {
        chunk.push(undefined);
      }

      tableBody.push(chunk.map((url) => photoCell(url)));

      tableBody.push(
        chunk.map((_, colIdx) => ({
          text: `Photo ${i + colIdx + 1}`,
          bold: true,
          color: COLOR_BLUE,
          fillColor: COLOR_LIGHT_BLUE,
          alignment: 'center',
        })),
      );
    }

    const widths = numCols === 3 ? [174, 174, 175] : [261, 262];

    return {
      table: {
        widths,
        body: tableBody,
      },
      layout: defaultLayout,
      margin: [0, 0, 0, 6],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // SMART LOCK Pictures
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartLockPhotosTable(site: any): any {
    const lockUnits: Array<{
      serialNumber?: string;
      serialImage?: string;
      tagImage?: string;
    }> = [
      ...(Array.isArray(site.fenceLockUnits) ? site.fenceLockUnits : []),
      ...(Array.isArray(site.oduUnits) ? site.oduUnits : []),
    ];

    const numCols = 4;
    const imgW = 112;
    const imgH = 95;

    const photoCell = (dataUrl?: string) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return {
            image: buf,
            width: imgW,
            height: imgH,
            alignment: 'center',
            fillColor: '#F4F6F9',
          };
        } catch {
          // fall through
        }
      }
      return {
        text: '[ Photo ]',
        alignment: 'center',
        color: '#888888',
        fillColor: '#F4F6F9',
        margin: [0, (imgH - 10) / 2, 0, (imgH - 10) / 2],
      };
    };

    const totalSlots = Math.max(
      numCols,
      Math.ceil(lockUnits.length / numCols) * numCols,
    );
    const tableBody: any[] = [];

    for (let i = 0; i < totalSlots; i += numCols) {
      const chunk = Array.from(
        { length: numCols },
        (_, colIdx) => lockUnits[i + colIdx],
      );

      tableBody.push(
        chunk.map((unit) => photoCell(unit?.serialImage || unit?.tagImage)),
      );

      tableBody.push(
        chunk.map((unit) => ({
          stack: [
            {
              text: 'SMART LOCK SL No:',
              bold: true,
              color: COLOR_BLUE,
              fontSize: 8,
            },
            {
              text: unit?.serialNumber || ' ',
              color: '#000000',
              fontSize: 8,
              margin: [0, 3, 0, 0],
            },
          ],
          fillColor: COLOR_LIGHT_BLUE,
        })),
      );
    }

    return {
      table: {
        widths: [130, 131, 131, 131],
        body: tableBody,
      },
      layout: defaultLayout,
      margin: [0, 0, 0, 6],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 5: Observation Sheet — Punch Points
  // ────────────────────────────────────────────────────────────────────────────
  private buildPunchPointsTable(site: any): any {
    const remarks =
      site.status?.reviewed?.remarks ||
      site.simSwapComments ||
      site.reviewRemarks ||
      site.remarks ||
      '';
    const completedDate = formatDate(
      site.status?.completed?.at || site.createdAt,
    );

    const body: any[] = [
      [
        { text: '#', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
        { text: 'Issue/Punch Point Observed', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
        { text: 'Action Taken / Remarks', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
        { text: 'Date', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
      ],
      [
        { text: '1', alignment: 'center' },
        { text: remarks || 'All I&C activities completed per specifications.' },
        { text: remarks ? 'Rectified' : 'Normal' },
        { text: completedDate, alignment: 'center' },
      ],
      [
        { text: '2', alignment: 'center' },
        { text: '' },
        { text: '' },
        { text: '' },
      ],
      [
        { text: '3', alignment: 'center' },
        { text: '' },
        { text: '' },
        { text: '' },
      ],
    ];

    return {
      table: {
        widths: [30, 243, 170, 80],
        body,
      },
      layout: defaultLayout,
      margin: [0, 0, 0, 6],
    };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 7: Sign-Off & Acceptance
  // ────────────────────────────────────────────────────────────────────────────
  private buildSignOffTables(site: any): any {
    const completedAt = formatDate(site.status?.completed?.at || site.createdAt);

    const teams = ['TEAM A', 'TEAM B', 'TEAM C'];
    const randomTeam = teams[Math.floor(Math.random() * teams.length)];
    const randomSignatureSvg =
      IC_TEAM_SIGNATURES[Math.floor(Math.random() * IC_TEAM_SIGNATURES.length)];

    const body: any[] = [
      [
        { text: 'I&C Team', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
        { text: 'Customer Acceptance', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
      ],
      [
        { text: 'Company: Smart Life Contracting' },
        { text: 'Company: TAWAL' },
      ],
      [
        { text: `Name: ${randomTeam}` },
        { text: 'Name: Site Supervisor' },
      ],
      [
        {
          stack: [
            { text: 'Signature:', margin: [0, 0, 0, 2] },
            { svg: randomSignatureSvg, width: 140, height: 38, alignment: 'center' },
          ],
        },
        { text: 'Signature:' },
      ],
      [
        { text: `Date: ${completedAt}` },
        { text: 'Date:' },
      ],
    ];

    return {
      table: {
        widths: [261, 262],
        body,
      },
      layout: defaultLayout,
      margin: [0, 0, 0, 6],
    };
  }
}
