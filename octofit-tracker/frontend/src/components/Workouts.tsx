/* import { CapabilityCard } from './CapabilityCard.js';
export default function Workouts() {
  return <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns." />;
}
*/
import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Workout = {
  _id?: string;
  title: string;
  reason: string;
};

export default function Workouts() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getJson<{ suggestions: Workout[] }>(
      `/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`,
    )
      .then(({ suggestions }) => {
        if (!cancelled) setWorkouts(suggestions);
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
      <h2>Workout suggestions</h2>

      {loading && <p role="status">Loading workouts...</p>}
      {error && <p role="alert">Unable to load workouts: {error}</p>}

      {!loading && !error && workouts.length === 0 && (
        <p>No workout suggestions yet.</p>
      )}

      {!loading && !error && workouts.length > 0 && (
        <ul>
          {workouts.map((workout, index) => (
            <li key={workout._id ?? `${workout.title}-${index}`}>
              <strong>{workout.title}</strong>: {workout.reason}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}