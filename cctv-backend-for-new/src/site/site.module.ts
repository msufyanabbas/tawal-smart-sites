import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SiteService } from './site.service';
import { SiteController } from './site.controller';
import { Site, SiteSchema } from './site.schema';
import { UserModule } from '../user/user.module';
import {
  ProjectProgram,
  ProjectProgramSchema,
} from '../project-program/project-program.schema';
import { ProjectProgramService } from '../project-program/project-program.service';
import { ProjectProgramController } from '../project-program/project-program.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Site.name, schema: SiteSchema },
      { name: ProjectProgram.name, schema: ProjectProgramSchema },
    ]),
    UserModule, // for technician existence/role checks during assign
  ],
  controllers: [SiteController, ProjectProgramController],
  providers: [SiteService, ProjectProgramService],
  exports: [SiteService, ProjectProgramService, MongooseModule],
})
export class SiteModule {}
