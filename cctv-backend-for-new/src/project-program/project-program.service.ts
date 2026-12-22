import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Site, SiteDocument } from '../site/site.schema';
import {
  ProjectProgram,
  ProjectProgramDocument,
} from './project-program.schema';

// Added once, the first time the server starts with an empty list.
const DEFAULT_PROGRAMS = [
  { key: 'COLLOCATION', label: 'Collocation' },
  { key: 'LEGACY', label: 'Legacy' },
  { key: 'CONSOLIDATION', label: 'Consolidation' },
];

/** "New Build 2" -> "NEW_BUILD_2" */
export const programKeyFromLabel = (label: string) =>
  label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

@Injectable()
export class ProjectProgramService implements OnModuleInit {
  private readonly logger = new Logger(ProjectProgramService.name);

  constructor(
    @InjectModel(ProjectProgram.name)
    private programModel: Model<ProjectProgramDocument>,
    @InjectModel(Site.name) private siteModel: Model<SiteDocument>,
  ) {}

  async onModuleInit() {
    if ((await this.programModel.estimatedDocumentCount()) === 0) {
      await this.programModel.insertMany(DEFAULT_PROGRAMS);
      this.logger.log('Seeded default project programs');
    }
  }

  /** All programs with how many sites use each. */
  async list() {
    const [programs, counts] = await Promise.all([
      this.programModel.find().sort({ label: 1 }).lean(),
      this.siteModel.aggregate<{ _id: string; n: number }>([
        { $match: { projectProgram: { $nin: [null, ''] } } },
        { $group: { _id: '$projectProgram', n: { $sum: 1 } } },
      ]),
    ]);
    const used = new Map(counts.map((c) => [c._id, c.n]));
    return programs.map((p) => ({
      _id: String(p._id),
      key: p.key,
      label: p.label,
      siteCount: used.get(p.key) ?? 0,
    }));
  }

  async create(label: string, userId?: string) {
    const clean = String(label ?? '').trim();
    const key = programKeyFromLabel(clean);
    if (!clean || !key) throw new BadRequestException('Enter a program name');
    if (clean.length > 60)
      throw new BadRequestException('Program name is too long');
    const exists = await this.programModel.findOne({ key });
    if (exists) {
      throw new BadRequestException(`"${exists.label}" already exists`);
    }
    const doc = await this.programModel.create({
      key,
      label: clean,
      createdBy: userId ? new Types.ObjectId(userId) : null,
    });
    return {
      _id: String(doc._id),
      key: doc.key,
      label: doc.label,
      siteCount: 0,
    };
  }

  /** Programs still used by sites cannot be deleted, so no site is left pointing at nothing. */
  async remove(id: string) {
    if (!Types.ObjectId.isValid(id))
      throw new NotFoundException('Program not found');
    const doc = await this.programModel.findById(id);
    if (!doc) throw new NotFoundException('Program not found');
    const inUse = await this.siteModel.countDocuments({
      projectProgram: doc.key,
    });
    if (inUse > 0) {
      throw new BadRequestException(
        `"${doc.label}" is used by ${inUse} site${inUse === 1 ? '' : 's'}. Move them to another program first.`,
      );
    }
    await doc.deleteOne();
    return { deleted: true };
  }

  /** Throws unless `key` is an existing program. */
  async assertExists(key: string) {
    const found = await this.programModel.exists({ key });
    if (!found) {
      throw new BadRequestException(`Unknown project program "${key}"`);
    }
  }
}
