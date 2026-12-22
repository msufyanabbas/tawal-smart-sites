import { type Site } from "@/types";
import {
  formatDateTime,
  projectProgramLabel,
  rmsScopeLabel,
} from "@/utils/helpers";
import { useProjectPrograms } from "@/hooks/useProjectPrograms";

export const SiteInfoCard: React.FC<{ site: Site }> = ({ site }) => {
  const { data: programs = [] } = useProjectPrograms();
  return (
  <div className="card">
    <div className="card-body grid gap-3 md:grid-cols-3">
      <div>
        <p className="text-xs uppercase text-slate-500">Tawal ID</p>
        <p className="font-medium text-slate-800">{site.tawalId}</p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">Region</p>
        <p className="font-medium text-slate-800">{site.region}</p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">City</p>
        <p className="font-medium text-slate-800">{site.siteCity}</p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">TCN</p>
        <p className="font-medium text-slate-800">{site.tcnNumber}</p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">Program</p>
        <p className="font-medium text-slate-800">
          {projectProgramLabel(site.projectProgram, programs)}
        </p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">Scope</p>
        <p className="font-medium text-slate-800">
          {rmsScopeLabel(site.rmsScope)}
        </p>
      </div>
      <div>
        <p className="text-xs uppercase text-slate-500">Created</p>
        <p className="font-medium text-slate-800">
          {formatDateTime(site.createdAt)}
        </p>
      </div>
    </div>
  </div>
);
};
