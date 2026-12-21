import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Site, SiteDocument } from '../site/site.schema';
import { User, UserDocument } from '../user/user.schema';
import { PmsAssignSitesDto } from './pms-integration.dto';

const norm = (v?: string) =>
  String(v ?? '')
    .trim()
    .toLowerCase();

@Injectable()
export class PmsIntegrationService {
  private readonly logger = new Logger(PmsIntegrationService.name);

  constructor(
    @InjectModel(Site.name) private siteModel: Model<SiteDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  /**
   * Assigns the given sites to the team head (looked up by email).
   *
   * Sites are matched by Tawal ID first, then by site name. A site that is
   * already completed is left alone unless the PMS marked it as a revisit —
   * finished work is not handed out again by accident.
   */
  async assignSites(dto: PmsAssignSitesDto) {
    const head = await this.userModel.findOne({ email: norm(dto.headEmail) });
    if (!head) {
      throw new BadRequestException(
        `No Smart Sites user with email ${dto.headEmail}. Create the team head's account first.`,
      );
    }
    if (head.role !== 'technician') {
      throw new BadRequestException(
        `${dto.headEmail} is a ${head.role}, not a technician, so sites cannot be assigned to them.`,
      );
    }

    const ids = dto.sites.map((s) => norm(s.siteId)).filter(Boolean);

    // Case-insensitive match without regex: load the candidates and compare.
    const candidates = await this.siteModel.find({
      $or: [
        {
          tawalId: {
            $in: [...new Set([...ids, ...ids.map((i) => i.toUpperCase())])],
          },
        },
        { siteName: { $in: dto.sites.map((s) => s.name).filter(Boolean) } },
      ],
    });
    const byTawal = new Map(candidates.map((d) => [norm(d.tawalId), d]));
    const byName = new Map(candidates.map((d) => [norm(d.siteName), d]));
    // Fallback for IDs whose case differs from what is stored.
    if (ids.length && byTawal.size < ids.length) {
      const extra = await this.siteModel.find({
        tawalId: {
          $in: ids.map((i) => new RegExp(`^${escapeRegex(i)}$`, 'i')),
        },
      });
      for (const d of extra) byTawal.set(norm(d.tawalId), d);
    }

    const assigned: string[] = [];
    const alreadyAssigned: string[] = [];
    const skippedCompleted: string[] = [];
    const notFound: string[] = [];

    for (const ref of dto.sites) {
      const label = ref.siteId || ref.name || '?';
      const doc =
        (ref.siteId && byTawal.get(norm(ref.siteId))) ||
        (ref.name && byName.get(norm(ref.name))) ||
        null;
      if (!doc) {
        notFound.push(label);
        continue;
      }

      const done = !!(
        doc.status?.completed?.done || doc.status?.reviewed?.done
      );
      if (done && !ref.revisit) {
        skippedCompleted.push(label);
        continue;
      }

      const current = doc.status?.assigned?.assignedTo;
      if (!done && current && String(current) === String(head._id)) {
        alreadyAssigned.push(label);
        continue;
      }

      doc.status.assigned = {
        done: true,
        at: new Date(),
        assignedTo: head._id,
      } as any;
      doc.assignedToEmail = head.email;
      doc.status.processing = { done: false } as any;
      doc.status.completed = { done: false } as any;
      doc.status.reviewed = { done: false } as any;
      await doc.save();
      assigned.push(label);
    }

    this.logger.log(
      `PMS zone "${dto.zoneName ?? ''}" → ${head.email}: ${assigned.length} assigned, ` +
        `${skippedCompleted.length} completed skipped, ${notFound.length} not found`,
    );

    return {
      headEmail: head.email,
      assigned,
      alreadyAssigned,
      skippedCompleted,
      notFound,
    };
  }
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
