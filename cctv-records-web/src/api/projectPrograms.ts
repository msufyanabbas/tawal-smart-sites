import apiClient from "./client";
import type { ProjectProgramItem } from "@/types";

export const listProjectPrograms = async (): Promise<ProjectProgramItem[]> =>
  (await apiClient.get<ProjectProgramItem[]>("/project-programs")).data;

export const createProjectProgram = async (
  label: string,
): Promise<ProjectProgramItem> =>
  (await apiClient.post<ProjectProgramItem>("/project-programs", { label }))
    .data;

export const deleteProjectProgram = async (id: string): Promise<void> => {
  await apiClient.delete(`/project-programs/${id}`);
};
