import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { RfpReportService } from './rfp/rfp-report.service';
import { WordReportService } from './word-report.service';
import { PdfReportService } from './pdf-report.service';
import { SiteModule } from '../site/site.module';

@Module({
  imports: [SiteModule],
  controllers: [ReportsController],
  providers: [ReportsService, RfpReportService, WordReportService, PdfReportService],
  exports: [RfpReportService, WordReportService, PdfReportService],
})
export class ReportsModule {}
