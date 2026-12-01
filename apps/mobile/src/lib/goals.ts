import { allRecords, composeRecords, nutritionGoalOf } from "@openphysio/knowledge";

/** Goals are knowledge records (D-23): their ids, labels, needs and nutrition come from there. */
export const goals = allRecords.goals;
/** Core's nutrition resolver reads this shape. */
export const nutritionGoals = goals.map((g) => ({ id: g.id, nutrition: nutritionGoalOf(g) }));
export const records = composeRecords();
export const muscleGroupIds = allRecords.muscleGroups.map((g) => g.id);
