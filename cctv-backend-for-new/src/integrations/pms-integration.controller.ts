import {
  Body,
  Controller,
  Headers,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { Public } from '../decorators/public.decorator';
import { PmsAssignSitesDto } from './pms-integration.dto';
import { PmsIntegrationService } from './pms-integration.service';

/**
 * Called server-to-server by the PMS when a Site Planner zone is assigned to a
 * team. Not behind the user JWT: the PMS proves itself with a shared key
 * (PMS_INTEGRATION_KEY) in the x-integration-key header.
 */
@Controller('integrations/pms')
export class PmsIntegrationController {
  constructor(private readonly service: PmsIntegrationService) {}

  @Public()
  @Post('assign-sites')
  assignSites(
    @Headers('x-integration-key') key: string | undefined,
    @Body() dto: PmsAssignSitesDto,
  ) {
    this.checkKey(key);
    return this.service.assignSites(dto);
  }

  private checkKey(key?: string) {
    const expected = process.env.PMS_INTEGRATION_KEY;
    if (!expected) {
      throw new UnauthorizedException('PMS integration is not configured');
    }
    const a = Buffer.from(String(key ?? ''));
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid integration key');
    }
  }
}
