/** Poses that can be recorded for tuning the shape rules. Keys 1..5 select them. */
export const POSE_LABELS = ['rabbit', 'dog', 'snail', 'swan', 'relaxed'] as const;

export type PoseLabel = (typeof POSE_LABELS)[number];
