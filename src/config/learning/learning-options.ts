export interface LearningOptions {
  readonly autoTools: boolean;
  readonly autoSkills: boolean;
  readonly review: boolean;
  readonly reviewToolCalls: number;
  readonly reviewOnResult: boolean;
}

export const DEFAULT_LEARNING_OPTIONS: LearningOptions = Object.freeze({
  autoTools: true,
  autoSkills: true,
  review: true,
  reviewToolCalls: 40,
  reviewOnResult: true,
});
