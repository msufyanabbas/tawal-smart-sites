import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Most rows a single uploaded file may carry. */
export const RFP_MATCH_MAX_ROWS = 2000;

/** One row read from the uploaded Excel file. */
export class RfpMatchRowDto {
  /** Row number in the spreadsheet, echoed back so the UI can point at it. */
  @IsOptional()
  @IsInt()
  row?: number;

  /** STC ID — stored as the site's `siteName` (e.g. ZJD344). */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  stcId?: string;

  /** Tawal ID (e.g. 1002141). */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  tawalId?: string;
}

/** Body for "match the rows of an uploaded file to existing sites". */
export class MatchRfpSitesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(RFP_MATCH_MAX_ROWS)
  @ValidateNested({ each: true })
  @Type(() => RfpMatchRowDto)
  rows: RfpMatchRowDto[];
}
