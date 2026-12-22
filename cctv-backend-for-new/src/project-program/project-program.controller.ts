import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../jwt/jwt-auth.guard';
import { RolesGuard } from '../roles/roles.guard';
import { Roles } from '../roles/roles.decorator';
import { Role } from '../user/role.enum';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../decorators/current-user.decorator';
import { ProjectProgramService } from './project-program.service';

class CreateProjectProgramDto {
  @IsString() @MinLength(1) @MaxLength(60) label: string;
}

@Controller('project-programs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectProgramController {
  constructor(private readonly service: ProjectProgramService) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Post()
  @Roles(Role.ADMIN)
  create(
    @Body() dto: CreateProjectProgramDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.create(dto.label, user?.userId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
