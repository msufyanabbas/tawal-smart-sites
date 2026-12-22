import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/api/projectPrograms";

const KEY = ["project-programs"] as const;

export const useProjectPrograms = () =>
  useQuery({
    queryKey: KEY,
    queryFn: api.listProjectPrograms,
    staleTime: 1000 * 60 * 5,
  });

export const useCreateProjectProgram = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createProjectProgram,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

export const useDeleteProjectProgram = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteProjectProgram,
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
};

/** Dropdown options for filters: every program, by key. */
export const useProjectProgramOptions = () => {
  const { data = [] } = useProjectPrograms();
  return data.map((p) => ({ value: p.key, label: p.label }));
};
