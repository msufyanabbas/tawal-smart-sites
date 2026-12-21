import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class PmsSiteRefDto {
  /** Tawal ID / STC ID / site ID as written in the PMS site planner. */
  @IsOptional() @IsString() siteId?: string;
  @IsOptional() @IsString() name?: string;
  /** True when the PMS sends a finished site back out on purpose (revisit). */
  @IsOptional() @IsBoolean() revisit?: boolean;
}

export class PmsAssignSitesDto {
  @IsEmail() headEmail!: string;
  @IsOptional() @IsString() teamName?: string;
  @IsOptional() @IsString() zoneName?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PmsSiteRefDto)
  sites!: PmsSiteRefDto[];
}
