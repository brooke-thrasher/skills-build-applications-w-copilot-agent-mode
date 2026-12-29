import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError('Activity details are required', 400);

  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string' ||
    !Types.ObjectId.isValid(userId) ||
    typeof teamId !== 'string' ||
    !Types.ObjectId.isValid(teamId)
  ) {
    throw httpError('Valid userId and teamId are required', 400);
  }
  if (typeof type !== 'string' || !type.trim()) throw httpError('Activity type is required', 400);
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw httpError('Minutes must be a positive number', 400);
  }

  const [user, team] = await Promise.all([User.exists({ _id: userId }), Team.exists({ _id: teamId })]);
  if (!user || !team) throw httpError('User or team not found', 404);

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError('Team details are required', 400);

  const { name, mascot } = input;
  if (typeof name !== 'string' || !name.trim()) throw httpError('Team name is required', 400);
  if (typeof mascot !== 'string' || !mascot.trim()) throw httpError('Team mascot is required', 400);

  const rawMembers = input.members ?? [];
  if (!Array.isArray(rawMembers)) {
    throw httpError('Members must be valid user IDs', 400);
  }

  const members = rawMembers.filter(
    (member): member is string => typeof member === 'string' && Types.ObjectId.isValid(member),
  );
  if (members.length !== rawMembers.length) throw httpError('Members must be valid user IDs', 400);

  const uniqueMembers = [...new Set(members)];
  if (uniqueMembers.length > 0) {
    const existingMembers = await User.find({ _id: { $in: uniqueMembers } }).select('_id').lean();
    if (existingMembers.length !== uniqueMembers.length) throw httpError('One or more team members were not found', 404);
  }

  return Team.create({ name: name.trim(), mascot: mascot.trim(), members: uniqueMembers });
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate([{ $group: { _id: '$team', totalPoints: { $sum: '$points' } } }]),
  ]);
  const pointsByTeam = new Map<string, number>();
  for (const total of pointTotals) pointsByTeam.set(total._id.toString(), total.totalPoints);

  return teams
    .map((team) => ({ teamName: team.name, totalPoints: pointsByTeam.get(team._id.toString()) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

function normalizeFocus(focus: string) {
  return focus.trim().toLowerCase();
}

function activityFocus(type: string) {
  switch (normalizeFocus(type)) {
    case 'run':
    case 'cycle':
    case 'walk':
    case 'swim':
      return 'endurance';
    default:
      return normalizeFocus(type);
  }
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).select('_id fitnessGoal').lean();
  if (!user) throw httpError('User not found', 404);

  const [recentActivities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(10).select('type').lean(),
    Workout.find().lean(),
  ]);
  const goalFocus = normalizeFocus(user.fitnessGoal);
  const recentFocuses = [...new Set(recentActivities.map(({ type }) => activityFocus(type)))];
  const preferredFocuses = [...new Set([goalFocus, ...recentFocuses].filter(Boolean))];
  const matchingFocus = preferredFocuses.find((focus) =>
    workouts.some((workout) => normalizeFocus(workout.focus) === focus),
  );
  const recommendations = matchingFocus
    ? workouts.filter((workout) => normalizeFocus(workout.focus) === matchingFocus)
    : workouts;

  return recommendations.map((workout) => {
    const focus = normalizeFocus(workout.focus);
    const reason =
      goalFocus === focus
        ? `Recommended to support your ${user.fitnessGoal} goal.`
        : recentFocuses.includes(focus)
          ? `Recommended based on your recent ${recentActivities
              .filter(({ type }) => activityFocus(type) === focus)
              .map(({ type }) => type)
              .join(', ')} activity.`
          : 'Recommended because it is an available workout.';
    return { ...workout, reason };
  });
}

export { User };
