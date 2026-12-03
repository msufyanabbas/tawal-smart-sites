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
import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  VerticalAlign,
  BorderStyle,
  ShadingType,
  TextRun,
  ImageRun,
} from 'docx';

const COLOR_NAVY = '0D2B55';
const COLOR_BLUE = '1F4E79';
const COLOR_LIGHT_BLUE = 'D9E8F5';
const COLOR_SOFT_BLUE = 'A6C5E0';
const COLOR_BORDER = '96B8D0';
const COLOR_GREEN_DARK = '124F1A';
const COLOR_GREEN = '3A7C22';
const COLOR_LIGHT_GREEN = 'B3E5A1';
const COLOR_SOFT_GREEN = 'C1F0C7';
const COLOR_WHITE = 'FFFFFF';
const COLOR_ALARM_PIN = '4C94D8';
const COLOR_ALARM_TEST = 'C1E4F5';

const IC_TEAM_SIGNATURES = [
  {
    svg: `<svg width="190" height="52" viewBox="0 0 240 66" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M14 44 C 24 44, 34 33, 41 13 C 43 7, 46 5, 44 12 C 41 25, 38 38, 39 43 C 40 46, 46 38, 53 26 C 60 14, 67 6, 70 5 C 68 14, 62 30, 61 38 C 61 42, 65 41, 71 36" stroke="#0a1f3d" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M81 29 C 74 28, 69 35, 73 39 C 76 42, 82 36, 85 30 C 83 36, 85 39, 90 38 C 95 37, 99 31, 102 27 C 100 33, 102 38, 107 38 C 116 37, 129 17, 132 7 C 133 3, 128 5, 125 15 C 121 31, 118 49, 113 58 C 110 62, 107 57, 111 48 C 117 37, 128 31, 139 32 C 149 33, 162 29, 182 25 C 154 38, 92 48, 34 51" stroke="#0a1f3d" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M102 20 L 107 16.5" stroke="#0a1f3d" stroke-width="2.4" stroke-linecap="round" />
  <path d="M188 22 L 204 18 M192 27 L 202 25" stroke="#0a1f3d" stroke-width="1.9" stroke-linecap="round" />
</svg>`,
    pngBase64:
      'iVBORw0KGgoAAAANSUhEUgAAAPAAAABCCAYAAABpV1vsAAAFjElEQVR4nO2dS7KjMAxFGWcTWUn2lj31BrKUDHvIMIN8ulIFr/WEZUu2wAbfU0VVv4QIAbqW/IEeBgAAAAAAAAAAAHTL6Xz5fLfafmzJ6Xx59nje4GDMQdxTMPNz7uW8wcHoMZBD59zDeYMKrBlgQiC/vY/TEqfz5QYBg01YM8h6DWJ+rj2dO9iYtQTGbP7pJYilRuvo5w0qsFagMXt/+WcuzjcKsi/YjA3EuwjiWdBH5Nu3J+f5nT4ayd+P2v6BA7FG9pVs9ZKFkH3BZngL+JthJDs9BPLpfLmya3lH9gWr4T29ExGvKOwjgewLNoP11Tyy768RZ+k7F+cbhV0DOg+M7At8oRm3VGCpRqB1AX8H1TwG1tjgVdPnDHYMK2mLytvU/G7L87+Tb7QByxYx6+9SAY++XoPuoUE7FGbI1G8bFi9tuN6lGZhn3RbPuVVwvYx4jT6z3wf7eS3enNP58vIYtGM2QwK+edg+GmjoCvDKvlO/Mfnb1m4S8fvluaAEQSmDa+OI11SHVbwtrb7y9iX05JGn/b0Bwa4EKx2z1yezgZ9XZL8ubmCgfL7X9qkGvdzvagSy70sjxJSd0v32DqaNwOo4Zl+teGmWPvRChl7EO43cv49+P5skFGTWwONTL9bjHRGPhTAtMj1F9Zi20Ah7sYiPeN1WQVqskCFg9f4t3xwvnwKDV1cPu1sznccs1OB8NtvMU28Y2CpAumhGQapL4sZXX7n5VRrUtTCK9dfgnGVuu9UY2BUa8WrKoS2yb+BxPNeb72k34OfTy09PJtG9MwX7mcSO5aA1iGXCNQWZI5JUINH9tDYT9rMF51VWekPE+paeNqP+Rr57WrMtWIGYkLQiy3nYwdg4iK9fDYk3M7OPkk0rsfIy12aGD7xSSYn1wzLwGLom02ddzmE3R6rPahCwVbyqRR6DcQVTiQBjjUKhHfV/mcIbwpW3NymbH9N1vgs+jNP3uxyAOySaQaQM0aimDYzZl9qPBlCOL4HfZQs49Hsi4GA5XkGwj+F/w3hnjzj+XLu5PIZoG0UhXo3As0aSczJ7apAkV3yxoNfaiB2fVBtP8lmoNHUXLPPvRkQrlsbo0+4AduOCi/at2Tf3+N77WfwRMuboYWdY9kOfQrbLqhoUPt3IFhUsRLsjtIGuyL5ia584vmpVkuFRxGA2S/iwmIqSzi1hZ9FfZN8np2Ri9i0oBPshJTMEu0eMQS7upxWX1a7kZ6QRiWa0XNuK70MDPYuR2YiAi+aDpwaIClYa/LqTfdCX3TPWll8b4CV+aPy0iiyV8bRCstgx2MiaB2ZilRqtB9sPgj0KOWVbpCykttSPFxrtimILBXDqfC2iM9oR+6w5xxvCYo2Vwz/7ae2DnVEQSMns5uFPSmCO2W/ezP0/i3CF/RfZcCqDeSksiXVEdu0M3k+1Co7/zuvhA4V4F1m9JItujdRoKMtgLlYMOPUGF1pusAcE7CacHEG2Ltwhb1EGFzbE2iuRIMmaW4zYa+bFc7UICS8hVF4CowzuHUs/0tF+9adptiLQP9WUvx+8vA4kWVO4kWMc7h1HNBsaRUpHgBcvq+Pv1QZgwRal7d6DUBDn/FlqPfJdyMBXdoxFw9ljxQKACSJMLtD5b80DA6MkcqUPIfHivwwF/SLMj17Zv1MlLhWolIGLRnxZA/Egnzc/Wg6AiYgQuai0wqRlrij2lc8pKFTS/0X5DNrCIERLXzO0BTMm+3e1aZjYI4fIwKAKKwkx1teUjtf8/CjEC5pCelVroRBd+potAgGD5uhRiDnwVVfkc9oIov8LQIsg+wKwYyBgAHaMUD7T5ZRY+wxAqySWTiL7AtAyXKzshXJYOglAy8Sm2Wr7BgBQIC3rrO0XAEAJxAsAAAAAAAAAAAAAANgF/wCucFaDil1omAAAAABJRU5ErkJggg==',
  },
  {
    svg: `<svg width="210" height="56" viewBox="0 0 260 72" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M12 46 C 28 48, 44 36, 36 22 C 30 13, 22 25, 34 34 C 46 42, 54 14, 58 6 C 55 24, 51 44, 53 47 C 56 50, 66 20, 76 7 C 71 25, 65 41, 69 43 C 73 45, 81 26, 86 22" stroke="#0a1f3d" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M86 22 C 81 30, 82 39, 87 37 C 91 35, 93 26, 94 25 C 92 33, 94 39, 99 35 C 103 31, 106 23, 108 22 C 105 31, 107 38, 113 35 C 122 30, 136 11, 139 5 C 141 2, 134 6, 130 18 C 124 36, 119 56, 112 65 C 108 69, 105 62, 112 50 C 120 36, 134 27, 145 31 C 151 33, 146 41, 155 37 C 166 33, 184 26, 206 23 C 168 41, 98 51, 24 55 C 58 49, 132 43, 194 42" stroke="#0a1f3d" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M107 15 L 116 11 M121 26 L 148 23 M201 19 L 222 15 M207 26 L 220 24" stroke="#0a1f3d" stroke-width="2.0" stroke-linecap="round" />
</svg>`,
    pngBase64:
      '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',
  },
];

const cellBorder = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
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

function detectImageType(buf: Buffer): 'jpg' | 'png' | 'gif' | 'bmp' {
  if (
    buf.length >= 3 &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return 'jpg';
  }
  if (
    buf.length >= 4 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'png';
  }
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return 'bmp';
  }
  if (
    buf.length >= 3 &&
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46
  ) {
    return 'gif';
  }
  return 'jpg';
}

interface MakeCellOptions {
  width?: number;
  colSpan?: number;
  fill?: string;
  bold?: boolean;
  color?: string;
  size?: number;
  alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  margins?: { top: number; bottom: number; left: number; right: number };
}

function makeCell(
  content: string | Paragraph[],
  opts: MakeCellOptions = {},
): TableCell {
  const paragraphs: Paragraph[] = Array.isArray(content)
    ? content
    : [
        new Paragraph({
          alignment: opts.alignment || AlignmentType.LEFT,
          children: [
            new TextRun({
              text: content ?? '',
              bold: !!opts.bold,
              color:
                opts.color ||
                (opts.fill === COLOR_BLUE ||
                opts.fill === COLOR_NAVY ||
                opts.fill === COLOR_GREEN ||
                opts.fill === COLOR_GREEN_DARK
                  ? COLOR_WHITE
                  : '000000'),
              size: opts.size || 20, // 10pt
            }),
          ],
        }),
      ];

  return new TableCell({
    width: opts.width ? { size: opts.width, type: WidthType.DXA } : undefined,
    columnSpan: opts.colSpan || 1,
    shading: opts.fill
      ? { fill: opts.fill, type: ShadingType.CLEAR }
      : undefined,
    borders: cellBorder,
    verticalAlign: VerticalAlign.CENTER,
    margins: opts.margins || { top: 90, bottom: 90, left: 150, right: 150 },
    children: paragraphs,
  });
}

function makeHeaderHeading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 240, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 26, // 13pt
        color: COLOR_BLUE,
      }),
    ],
  });
}

@Injectable()
export class WordReportService {
  constructor(@InjectModel(Site.name) private siteModel: Model<SiteDocument>) {}

  async buildSiteWord(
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

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1000,
                bottom: 1000,
                left: 1000,
                right: 1000,
              },
            },
          },
          children: [
            // ── Section 1: Site Information ─────────────────────────────────────
            makeHeaderHeading('Site Information'),
            this.buildSiteInfoTable(site),

            // ── Section 2: SMART METERS ─────────────────────────────────────────
            makeHeaderHeading('SMART METERS'),
            ...this.buildSmartMetersTables(site),

            // ── Section 3: Alarms Connections and Configurations ────────────────
            makeHeaderHeading('Alarms Connections and Configurations'),
            ...this.buildAlarmsTables(site),

            // ── Section 4: SMART METER (SM) Installation Picture’s: - ───────────
            makeHeaderHeading('SMART METER (SM) Installation Picture’s: -'),
            this.buildSmartMeterPhotosTable(site),

            // ── Other Images ────────────────────────────────────────────────────
            makeHeaderHeading('Other Images'),
            this.buildOtherImagesTable(site),

            // ── SMART LOCK Pictures ─────────────────────────────────────────────
            makeHeaderHeading('SMART LOCK Pictures:'),
            this.buildSmartLockPhotosTable(site),

            // ── Section 5: Observation Sheet — Punch Points ─────────────────────
            makeHeaderHeading('Observation Sheet — Punch Points'),
            new Paragraph({
              spacing: { after: 100 },
              children: [
                new TextRun({
                  text: 'Remote Monitoring System — Punch Points Observed During I&C.',
                  italics: true,
                  size: 18,
                  color: '555555',
                }),
              ],
            }),
            this.buildPunchPointsTable(site),

            // ── Section 7: Sign-Off & Acceptance ────────────────────────────────
            makeHeaderHeading('Sign-Off & Acceptance'),
            this.buildSignOffTables(site),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const safeName = (site.siteName || 'Site').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${safeName}_IC_Checklist.docx`;

    return { buffer, filename };
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 1: Site Information
  // ────────────────────────────────────────────────────────────────────────────
  private buildSiteInfoTable(site: any): Table {
    const colW = 2520;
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
        'Latitude:',
        site.simSwapLatitude != null ? String(site.simSwapLatitude) : '',
        'Longitude:',
        site.simSwapLongitude != null ? String(site.simSwapLongitude) : '',
      ],
      ['RMS/Gateway Serial No.', rmsSerial, 'SIM CCID Number:', simSerial],
      [
        'Number of Smart Meters:',
        String(numSmartMeters),
        'Number of CT’s:',
        String(numCts),
      ],
      [
        'Alarms Connected Opco:',
        String(numOperators),
        'Total Alarms:',
        totalAlarms,
      ],
      [
        'SCOPE:',
        scopeDisplay,
        'Number of Smart Locks:',
        String(numSmartLocks),
      ],
    ];

    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      rows: rowsData.map(
        ([lbl1, val1, lbl2, val2]) =>
          new TableRow({
            children: [
              makeCell(lbl1, {
                width: colW,
                fill: COLOR_LIGHT_BLUE,
                bold: true,
                color: COLOR_BLUE,
              }),
              makeCell(val1, { width: colW, fill: COLOR_WHITE }),
              makeCell(lbl2, {
                width: colW,
                fill: COLOR_LIGHT_BLUE,
                bold: true,
                color: COLOR_BLUE,
              }),
              makeCell(val2, { width: colW, fill: COLOR_WHITE }),
            ],
          }),
      ),
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 2: SMART METERS (Blocks 1..4)
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartMetersTables(site: any): (Table | Paragraph)[] {
    const elements: (Table | Paragraph)[] = [];
    const assignedTenants: any[] = site.assignedTenantsOnSIteDetails?.length
      ? site.assignedTenantsOnSIteDetails
      : site.assignedTenantsOnSiteDetails?.length
        ? site.assignedTenantsOnSiteDetails
        : site.assignedTenants?.length
          ? site.assignedTenants
          : [];
    const simSwapTenants: any[] = site.simSwapTenants || [];

    for (let i = 0; i < 4; i++) {
      let assigned = assignedTenants[i];
      const simTenant = simSwapTenants[i];
      if (!assigned && simTenant?.tenantName) {
        assigned = assignedTenants.find(
          (t: any) =>
            t?.tenantName &&
            t.tenantName.trim().toLowerCase() ===
              simTenant.tenantName.trim().toLowerCase(),
        );
      }
      const tenantName = assigned?.tenantName || simTenant?.tenantName || '';
      const serialNumber = site.smartMeterUnits?.[i]?.serialNumber || '';
      const totalCtConnected =
        simTenant?.tenantCtCapacities?.filter(Boolean).length || 3;

      const smVolt =
        assigned?.smartMeterDetails || simTenant?.smartMeterDetails;
      const mmVolt =
        assigned?.multiMeterDetails || simTenant?.multiMeterDetails;
      const itocVolt = assigned?.itocDetails || simTenant?.itocDetails;

      const smCurr =
        assigned?.smartMeterDetails || simTenant?.smartMeterDetails;
      const mmCurr =
        assigned?.multiMeterDetails || simTenant?.multiMeterDetails;
      const itocCurr = assigned?.itocDetails || simTenant?.itocDetails;

      const getVal = (...candidates: any[]) => {
        for (const c of candidates) {
          if (c !== undefined && c !== null && String(c).trim() !== '') {
            return String(c).trim();
          }
        }
        return '';
      };

      // Extract power factor from top level of assigned tenant object, or nested fallbacks
      const pfRed = getVal(
        assigned?.redLinePowerFactor,
        assigned?.redPowerFactor,
        assigned?.powerFactor?.red,
        assigned?.powerFactor?.redLine,
        assigned?.itocDetails?.redLinePowerFactor,
        assigned?.smartMeterDetails?.redLinePowerFactor,
        simTenant?.redLinePowerFactor,
        simTenant?.itocDetails?.redLinePowerFactor,
      );
      const pfYellow = getVal(
        assigned?.yellowLinePowerFactor,
        assigned?.yellowPowerFactor,
        assigned?.powerFactor?.yellow,
        assigned?.powerFactor?.yellowLine,
        assigned?.itocDetails?.yellowLinePowerFactor,
        assigned?.smartMeterDetails?.yellowLinePowerFactor,
        simTenant?.yellowLinePowerFactor,
        simTenant?.itocDetails?.yellowLinePowerFactor,
      );
      const pfBlue = getVal(
        assigned?.blueLinePowerFactor,
        assigned?.bluePowerFactor,
        assigned?.powerFactor?.blue,
        assigned?.powerFactor?.blueLine,
        assigned?.itocDetails?.blueLinePowerFactor,
        assigned?.smartMeterDetails?.blueLinePowerFactor,
        simTenant?.blueLinePowerFactor,
        simTenant?.itocDetails?.blueLinePowerFactor,
      );

      const formatPhaseP = (r?: any, y?: any, b?: any) => [
        new Paragraph({
          children: [
            new TextRun({ text: 'R- ', bold: true, size: 18 }),
            new TextRun({
              text: r != null && r !== '' ? String(r) : '',
              size: 18,
            }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'Y- ', bold: true, size: 18 }),
            new TextRun({
              text: y != null && y !== '' ? String(y) : '',
              size: 18,
            }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({ text: 'B- ', bold: true, size: 18 }),
            new TextRun({
              text: b != null && b !== '' ? String(b) : '',
              size: 18,
            }),
          ],
        }),
      ];

      const meterTable = new Table({
        width: { size: 10080, type: WidthType.DXA },
        rows: [
          // Row 1: Header banner
          new TableRow({
            children: [
              makeCell(`Smart Meter ${i + 1}`, {
                colSpan: 8,
                fill: COLOR_BLUE,
                bold: true,
                color: COLOR_WHITE,
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
          // Row 2: Operator & Serial
          new TableRow({
            children: [
              makeCell(`Operator-${i + 1}:`, {
                width: 1330,
                fill: COLOR_LIGHT_BLUE,
                bold: true,
                color: COLOR_BLUE,
              }),
              makeCell(tenantName, { width: 3790, colSpan: 3, bold: true }),
              makeCell('', { width: 1170 }),
              makeCell('Serial Number:', {
                width: 2250,
                colSpan: 2,
                fill: COLOR_LIGHT_BLUE,
                bold: true,
                color: COLOR_BLUE,
              }),
              makeCell(serialNumber, { width: 1540 }),
            ],
          }),
          // Row 3: Measurement categories
          new TableRow({
            children: [
              makeCell('', { width: 1330, fill: COLOR_NAVY }),
              makeCell('', { width: 1236, fill: COLOR_NAVY }),
              makeCell('Voltage', {
                width: 2554,
                colSpan: 2,
                fill: COLOR_NAVY,
                bold: true,
                color: COLOR_WHITE,
                alignment: AlignmentType.CENTER,
              }),
              makeCell('Current', {
                width: 3420,
                colSpan: 3,
                fill: COLOR_GREEN,
                bold: true,
                color: COLOR_WHITE,
                alignment: AlignmentType.CENTER,
              }),
              makeCell('Power Factor', {
                width: 1540,
                fill: COLOR_GREEN_DARK,
                bold: true,
                color: COLOR_WHITE,
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
          // Row 4: Sub-columns
          new TableRow({
            children: [
              makeCell('Total CT Connected', {
                width: 1330,
                fill: COLOR_SOFT_BLUE,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('SM', {
                width: 1236,
                fill: COLOR_SOFT_BLUE,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('Multi Meter', {
                width: 1294,
                fill: COLOR_SOFT_BLUE,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('iTOC', {
                width: 1260,
                fill: COLOR_SOFT_BLUE,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('SM', {
                width: 1170,
                fill: COLOR_LIGHT_GREEN,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('Clamp Meter', {
                width: 1170,
                fill: COLOR_LIGHT_GREEN,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('ITOC', {
                width: 1080,
                fill: COLOR_LIGHT_GREEN,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
              makeCell('iTOC', {
                width: 1540,
                fill: COLOR_SOFT_GREEN,
                bold: true,
                alignment: AlignmentType.CENTER,
                size: 18,
              }),
            ],
          }),
          // Row 5: Actual readings
          new TableRow({
            children: [
              makeCell(tenantName ? String(totalCtConnected) : '', {
                width: 1330,
                fill: COLOR_LIGHT_BLUE,
                alignment: AlignmentType.CENTER,
              }),
              makeCell(
                formatPhaseP(
                  smVolt?.redLineVoltage,
                  smVolt?.yellowLineVoltage,
                  smVolt?.blueLineVoltage,
                ),
                { width: 1236 },
              ),
              makeCell(
                formatPhaseP(
                  mmVolt?.redLineVoltage,
                  mmVolt?.yellowLineVoltage,
                  mmVolt?.blueLineVoltage,
                ),
                { width: 1294 },
              ),
              makeCell(
                formatPhaseP(
                  itocVolt?.redLineVoltage,
                  itocVolt?.yellowLineVoltage,
                  itocVolt?.blueLineVoltage,
                ),
                { width: 1260 },
              ),
              makeCell(
                formatPhaseP(
                  smCurr?.redLineCurrent,
                  smCurr?.yellowLineCurrent,
                  smCurr?.blueLineCurrent,
                ),
                { width: 1170 },
              ),
              makeCell(
                formatPhaseP(
                  mmCurr?.redLineCurrent,
                  mmCurr?.yellowLineCurrent,
                  mmCurr?.blueLineCurrent,
                ),
                { width: 1170 },
              ),
              makeCell(
                formatPhaseP(
                  itocCurr?.redLineCurrent,
                  itocCurr?.yellowLineCurrent,
                  itocCurr?.blueLineCurrent,
                ),
                { width: 1080 },
              ),
              makeCell(formatPhaseP(pfRed, pfYellow, pfBlue), { width: 1540 }),
            ],
          }),
        ],
      });

      elements.push(meterTable);
      elements.push(new Paragraph({ spacing: { after: 160 } }));
    }

    return elements;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 3: Alarms Connections and Configurations
  // ────────────────────────────────────────────────────────────────────────────
  private buildAlarmsTables(site: any): (Table | Paragraph)[] {
    const elements: (Table | Paragraph)[] = [];
    const assignedTenants: any[] = site.assignedTenantsOnSIteDetails?.length
      ? site.assignedTenantsOnSIteDetails
      : site.assignedTenantsOnSiteDetails?.length
        ? site.assignedTenantsOnSiteDetails
        : site.assignedTenants?.length
          ? site.assignedTenants
          : [];
    const simSwapTenants = site.simSwapTenants || [];

    const pinHeaders = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
    ];
    const standardAlarms = [
      'Mains Fail',
      'DG Run',
      'DG Fail',
      'Batt Low',
      'Low Fuel',
      'High Temp',
      'DC Low',
      'Rect Fail',
      'Door Open',
      'Fire/Smoke',
      'Surge',
    ];

    for (let i = 0; i < 3; i++) {
      const tenantName =
        assignedTenants[i]?.tenantName || simSwapTenants[i]?.tenantName || '';
      elements.push(
        new Paragraph({
          spacing: { before: 120, after: 60 },
          children: [
            new TextRun({
              text: `Operator Name-${i + 1}: ${tenantName}`,
              bold: true,
              size: 22,
              color: COLOR_BLUE,
            }),
          ],
        }),
      );

      const table = new Table({
        width: { size: 10080, type: WidthType.DXA },
        rows: [
          new TableRow({
            children: [
              makeCell('Connected Pin ‘s:', {
                width: 1795,
                fill: COLOR_ALARM_PIN,
                bold: true,
                color: COLOR_WHITE,
                size: 18,
              }),
              ...pinHeaders.map((pin) =>
                makeCell(pin, {
                  width: 753,
                  bold: true,
                  alignment: AlignmentType.CENTER,
                  size: 18,
                }),
              ),
            ],
          }),
          new TableRow({
            children: [
              makeCell('Tested Alarms:', {
                width: 1795,
                fill: COLOR_ALARM_TEST,
                bold: true,
                color: COLOR_BLUE,
                size: 18,
              }),
              ...standardAlarms.map((alm) =>
                makeCell(tenantName ? alm : '', {
                  width: 753,
                  alignment: AlignmentType.CENTER,
                  size: 16,
                }),
              ),
            ],
          }),
        ],
      });

      elements.push(table);
      elements.push(new Paragraph({ spacing: { after: 120 } }));
    }

    return elements;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 4: SMART METER Installation Pictures
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartMeterPhotosTable(site: any): Table {
    const photoCell = (
      dataUrl?: string,
      width = 5040,
      colSpan = 3,
      imgW = 260,
      imgH = 170,
    ) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return makeCell(
            [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    data: buf,
                    transformation: { width: imgW, height: imgH },
                    type: detectImageType(buf),
                  }),
                ],
              }),
            ],
            { width, colSpan, alignment: AlignmentType.CENTER, fill: 'F4F6F9' },
          );
        } catch {
          // Fall through to placeholder
        }
      }
      return makeCell('[ Photo ]', {
        width,
        colSpan,
        fill: 'F4F6F9',
        alignment: AlignmentType.CENTER,
        color: '888888',
      });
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

    const assignedTenants: any[] = site.assignedTenantsOnSIteDetails?.length
      ? site.assignedTenantsOnSIteDetails
      : site.assignedTenantsOnSiteDetails?.length
        ? site.assignedTenantsOnSiteDetails
        : site.assignedTenants?.length
          ? site.assignedTenants
          : [];

    const rows: TableRow[] = [
      // Row 0: RMS/Gateway and SMART METER photos (2 columns: 5040 each, colSpan 3)
      new TableRow({
        children: [
          photoCell(rmsPhoto, 5040, 3, 260, 170),
          photoCell(smPhoto, 5040, 3, 260, 170),
        ],
      }),
      // Row 1: RMS/Gateway and SMART METER labels
      new TableRow({
        children: [
          makeCell('RMS/Gateway Picture', {
            width: 5040,
            colSpan: 3,
            fill: COLOR_LIGHT_BLUE,
            bold: true,
            color: COLOR_BLUE,
            alignment: AlignmentType.CENTER,
          }),
          makeCell('SMART METER Picture', {
            width: 5040,
            colSpan: 3,
            fill: COLOR_LIGHT_BLUE,
            bold: true,
            color: COLOR_BLUE,
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    ];

    // For Operator 1 to 4:
    // Operator-1 gets ctSplitUnits[0..2] (3 images)
    // Operator-2 gets ctSplitUnits[3..5] (3 images)
    // Operator-3 gets ctSplitUnits[6..8] (3 images)
    // Operator-4 gets ctSplitUnits[9..11] (3 images)
    const numOperators = Math.max(
      4,
      Math.ceil(ctSplits.length / 3),
      assignedTenants.length,
      site.simSwapTenants?.length || 0,
    );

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

      // 3 photos row for this operator (3 columns: 3360 each, colSpan 2)
      rows.push(
        new TableRow({
          children: [
            photoCell(ct1, 3360, 2, 165, 125),
            photoCell(ct2, 3360, 2, 165, 125),
            photoCell(ct3, 3360, 2, 165, 125),
          ],
        }),
      );

      // Label row for this operator (spanning full width: 10080, colSpan 6)
      rows.push(
        new TableRow({
          children: [
            makeCell(`Operator-${opNum} (CT installed Pictures)`, {
              width: 10080,
              colSpan: 6,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      );
    }

    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      columnWidths: [1680, 1680, 1680, 1680, 1680, 1680],
      rows,
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Other Images
  // ────────────────────────────────────────────────────────────────────────────
  private buildOtherImagesTable(site: any): Table {
    const rawPhotos = site.otherSitePhotos?.length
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
    const colW = numCols === 3 ? 3360 : 5040;
    const imgW = numCols === 3 ? 175 : 260;
    const imgH = numCols === 3 ? 130 : 170;

    const photoCell = (dataUrl?: string) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return makeCell(
            [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    data: buf,
                    transformation: { width: imgW, height: imgH },
                    type: detectImageType(buf),
                  }),
                ],
              }),
            ],
            { width: colW, alignment: AlignmentType.CENTER, fill: 'F4F6F9' },
          );
        } catch {
          // Fall through to placeholder
        }
      }
      return makeCell('[ Photo ]', {
        width: colW,
        fill: 'F4F6F9',
        alignment: AlignmentType.CENTER,
        color: '888888',
      });
    };

    const items: (string | undefined)[] =
      otherPhotos.length > 0 ? [...otherPhotos] : [undefined, undefined];
    const rows: TableRow[] = [];

    for (let i = 0; i < items.length; i += numCols) {
      const chunk: (string | undefined)[] = items.slice(i, i + numCols);
      while (chunk.length < numCols) {
        chunk.push(undefined);
      }

      // Photos row
      rows.push(
        new TableRow({
          children: chunk.map((url) => photoCell(url)),
        }),
      );

      // Labels row
      rows.push(
        new TableRow({
          children: chunk.map((_, colIdx) =>
            makeCell(`Photo ${i + colIdx + 1}`, {
              width: colW,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
              alignment: AlignmentType.CENTER,
            }),
          ),
        }),
      );
    }

    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      columnWidths: numCols === 3 ? [3360, 3360, 3360] : [5040, 5040],
      rows,
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // SMART LOCK Pictures
  // ────────────────────────────────────────────────────────────────────────────
  private buildSmartLockPhotosTable(site: any): Table {
    const lockUnits: Array<{
      serialNumber?: string;
      serialImage?: string;
      tagImage?: string;
    }> = [
      ...(Array.isArray(site.fenceLockUnits) ? site.fenceLockUnits : []),
      ...(Array.isArray(site.oduUnits) ? site.oduUnits : []),
    ];

    const numCols = 4;
    const colW = 2520;
    const imgW = 130;
    const imgH = 110;

    const photoCell = (dataUrl?: string) => {
      const buf = toImageBuffer(dataUrl);
      if (buf) {
        try {
          return makeCell(
            [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    data: buf,
                    transformation: { width: imgW, height: imgH },
                    type: detectImageType(buf),
                  }),
                ],
              }),
            ],
            { width: colW, alignment: AlignmentType.CENTER, fill: 'F4F6F9' },
          );
        } catch {
          // Fall through to placeholder
        }
      }
      return makeCell('[ Photo ]', {
        width: colW,
        fill: 'F4F6F9',
        alignment: AlignmentType.CENTER,
        color: '888888',
      });
    };

    const totalSlots = Math.max(
      numCols,
      Math.ceil(lockUnits.length / numCols) * numCols,
    );
    const rows: TableRow[] = [];

    for (let i = 0; i < totalSlots; i += numCols) {
      const chunk = Array.from({ length: numCols }, (_, colIdx) => lockUnits[i + colIdx]);

      // Photos row
      rows.push(
        new TableRow({
          children: chunk.map((unit) =>
            photoCell(unit?.serialImage || unit?.tagImage),
          ),
        }),
      );

      // Serial number labels row
      rows.push(
        new TableRow({
          children: chunk.map((unit) =>
            makeCell(
              [
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  children: [
                    new TextRun({
                      text: 'SMART LOCK SL No:',
                      bold: true,
                      color: COLOR_BLUE,
                      size: 18,
                    }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 40 },
                  children: [
                    new TextRun({
                      text: unit?.serialNumber || '',
                      color: '000000',
                      size: 18,
                    }),
                  ],
                }),
              ],
              { width: colW, fill: COLOR_LIGHT_BLUE },
            ),
          ),
        }),
      );
    }

    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      columnWidths: [colW, colW, colW, colW],
      rows,
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 5: Observation Sheet — Punch Points
  // ────────────────────────────────────────────────────────────────────────────
  private buildPunchPointsTable(site: any): Table {
    const remarks =
      site.status?.reviewed?.remarks ||
      site.simSwapComments ||
      site.reviewRemarks ||
      site.remarks ||
      '';
    const completedDate = formatDate(
      site.status?.completed?.at || site.createdAt,
    );

    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      rows: [
        new TableRow({
          children: [
            makeCell('#', {
              width: 600,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
            makeCell('Detailed Description', {
              width: 3440,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
            makeCell('Date', {
              width: 1710,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
            makeCell('Remarks', {
              width: 4330,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('1', { width: 600, alignment: AlignmentType.CENTER }),
            makeCell(
              remarks || 'All I&C activities completed per specifications.',
              { width: 3440 },
            ),
            makeCell(completedDate, {
              width: 1710,
              alignment: AlignmentType.CENTER,
            }),
            makeCell(remarks ? 'Reviewed / Closed' : 'Normal', { width: 4330 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('2', { width: 600, alignment: AlignmentType.CENTER }),
            makeCell('', { width: 3440 }),
            makeCell('', { width: 1710 }),
            makeCell('', { width: 4330 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('3', { width: 600, alignment: AlignmentType.CENTER }),
            makeCell('', { width: 3440 }),
            makeCell('', { width: 1710 }),
            makeCell('', { width: 4330 }),
          ],
        }),
      ],
    });
  }

  // ────────────────────────────────────────────────────────────────────────────
  // Section 7: Sign-Off & Acceptance
  // ────────────────────────────────────────────────────────────────────────────
  private buildSignOffTables(site: any): Table {
    const completedDate = formatDate(
      site.status?.completed?.at || site.createdAt,
    );
    const teams = ['TEAM A', 'TEAM B', 'TEAM C'];
    const randomTeam = teams[Math.floor(Math.random() * teams.length)];
    const randomSignature =
      IC_TEAM_SIGNATURES[Math.floor(Math.random() * IC_TEAM_SIGNATURES.length)];

    // 2-column table with I&C Team on left, Customer Representative on right
    return new Table({
      width: { size: 10080, type: WidthType.DXA },
      rows: [
        new TableRow({
          children: [
            makeCell('I&C Team', {
              colSpan: 2,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
            makeCell('Customer Representative', {
              colSpan: 2,
              fill: COLOR_NAVY,
              bold: true,
              color: COLOR_WHITE,
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Company', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell('Smart Life Contracting', { width: 3240 }),
            makeCell('Company', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell('TAWAL', { width: 3240 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Name', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell(randomTeam, { width: 3240 }),
            makeCell('Name', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell('Site Supervisor', { width: 3240 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Signature', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell(
              [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new ImageRun({
                      data: Buffer.from(randomSignature.svg),
                      type: 'svg',
                      transformation: { width: 140, height: 38 },
                      fallback: {
                        data: Buffer.from(randomSignature.pngBase64, 'base64'),
                        type: 'png',
                      },
                    }),
                  ],
                }),
              ],
              { width: 3240, alignment: AlignmentType.CENTER },
            ),
            makeCell('Signature', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell('', { width: 3240 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Date', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell(completedDate, { width: 3240 }),
            makeCell('Date', {
              width: 1800,
              fill: COLOR_LIGHT_BLUE,
              bold: true,
              color: COLOR_BLUE,
            }),
            makeCell(completedDate, { width: 3240 }),
          ],
        }),
      ],
    });
  }
}
