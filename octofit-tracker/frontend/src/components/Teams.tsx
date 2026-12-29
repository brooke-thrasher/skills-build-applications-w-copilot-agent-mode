/*import { CapabilityCard } from './CapabilityCard.js';
export default function Teams() {
  return <CapabilityCard title="Teams" description="Manage teams and members." />;
}
*/
import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  _id?: string;
  name: string;
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getJson<{ teams: Team[] }>('/api/teams')
      .then(({ teams }) => {
        if (!cancelled) setTeams(teams);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : 'Unexpected error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <h2>Teams</h2>

      {loading && <p role="status">Loading teams...</p>}
      {error && <p role="alert">Unable to load teams: {error}</p>}

      {!loading && !error && teams.length === 0 && <p>No teams yet.</p>}

      {!loading && !error && teams.length > 0 && (
        <ul>
          {teams.map((team, index) => (
            <li key={team._id ?? `${team.name}-${index}`}>{team.name}</li>
          ))}
        </ul>
      )}
    </section>
  );
}