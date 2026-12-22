import { useEffect, useState } from "react";
import { getProjectPrograms } from "../api/siteService";
import { ProjectProgramItem } from "../types";

/** Project programs from the server (added/deleted by admins on the web). */
export function useProjectPrograms() {
  const [programs, setPrograms] = useState<ProjectProgramItem[]>([]);
  useEffect(() => {
    let alive = true;
    getProjectPrograms().then((res) => {
      if (alive && res.success && res.data) setPrograms(res.data);
    });
    return () => {
      alive = false;
    };
  }, []);
  return programs;
}
