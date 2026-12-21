import { Module } from '@nestjs/common';
import { SiteModule } from '../site/site.module';
import { UserModule } from '../user/user.module';
import { PmsIntegrationController } from './pms-integration.controller';
import { PmsIntegrationService } from './pms-integration.service';

@Module({
  imports: [SiteModule, UserModule],
  controllers: [PmsIntegrationController],
  providers: [PmsIntegrationService],
})
export class PmsIntegrationModule {}
