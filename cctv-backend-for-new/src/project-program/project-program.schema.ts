import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProjectProgramDocument = HydratedDocument<ProjectProgram>;

/**
 * A program a site can belong to (Collocation, Legacy, …). Admins can add and
 * delete programs; sites store the program's `key`.
 */
@Schema({ timestamps: true })
export class ProjectProgram {
  // Stable value saved on sites, e.g. "COLLOCATION" or "NEW_BUILD".
  @Prop({ required: true, unique: true, trim: true, uppercase: true })
  key: string;

  // Name shown in dropdowns, e.g. "New Build".
  @Prop({ required: true, trim: true })
  label: string;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy?: Types.ObjectId | null;
}

export const ProjectProgramSchema =
  SchemaFactory.createForClass(ProjectProgram);
