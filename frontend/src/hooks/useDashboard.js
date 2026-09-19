import { useState, useEffect, useCallback } from "react";
import { api } from "../api/dashboard";

export function useFetch(fn, deps = []) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await fn());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, deps); // eslint-disable-line

  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

export function useDashboard(filters = {}) {
  const { start_date, end_date, user_id, project_id } = filters;
  const filterDeps = [start_date, end_date, user_id, project_id];

  const summary          = useFetch(() => api.summary(), []);
  const productivity     = useFetch(() => api.productivity({ start_date, end_date, user_id, project_id }), filterDeps);
  const tasksByStatus    = useFetch(() => api.tasksByStatus(), []);
  const tasksByPriority  = useFetch(() => api.tasksByPriority(), []);
  const projectProgress  = useFetch(() => api.projectProgress(), []);
  const userProductivity = useFetch(() => api.userProductivity(), []);
  const recentActivity   = useFetch(() => api.recentActivity({ page: 1, page_size: 10 }), []);
  const deadlines        = useFetch(() => api.upcomingDeadlines(), []);

  return { summary, productivity, tasksByStatus, tasksByPriority, projectProgress, userProductivity, recentActivity, deadlines };
}
