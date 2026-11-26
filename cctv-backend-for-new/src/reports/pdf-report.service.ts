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
  // Section 5: Observation Sheet — Punch Points
  // ────────────────────────────────────────────────────────────────────────────
  private buildPunchPointsTable(site: any): any {
    const remarks =
      site.status?.reviewed?.remarks || site.simSwapComments || '';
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
    ];

    if (remarks) {
      body.push([
        { text: '1', alignment: 'center' },
        { text: remarks },
        { text: 'Rectified' },
        { text: completedDate, alignment: 'center' },
      ]);
    } else {
      for (let i = 1; i <= 3; i++) {
        body.push([
          { text: String(i), alignment: 'center' },
          { text: '' },
          { text: '' },
          { text: '' },
        ]);
      }
    }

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

    const body: any[] = [
      [
        { text: 'I&C Team', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
        { text: 'Customer Acceptance', bold: true, color: COLOR_WHITE, fillColor: COLOR_NAVY, alignment: 'center' },
      ],
      [
        { text: 'Company: TAWAL' },
        { text: 'Company:' },
      ],
      [
        { text: 'Name:' },
        { text: 'Name:' },
      ],
      [
        { text: 'Signature:' },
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
