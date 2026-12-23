import { distanceMeters } from '@/lib/listings';

/**
 * What living in a building is like, from people who have.
 *
 * Fixed questions and fixed answers, with no free text: "the landlord is a
 * crook" cannot be checked, helps nobody compare, and can get a tenant sued.
 */
export const TOPICS = ['water', 'gas', 'power', 'flooding', 'landlord'] as const;
export type Topic = (typeof TOPICS)[number];
/** 2 is no trouble, 1 is sometimes, 0 is often. */
export type Score = 0 | 1 | 2;

export type BuildingReport = {
  id: string;
  lat: number;
  lng: number;
  answers: Partial<Record<Topic, Score>>;
  createdAt: string;
};

export type TopicSummary = { topic: Topic; score: Score; count: number };

/** Two pins for one building are rarely further apart than this. */
const SAME_BUILDING_M = 25;

export function reportsFor(reports: BuildingReport[], at: { lat: number; lng: number }) {
  return reports.filter(
    (report) => distanceMeters(at.lat, at.lng, report.lat, report.lng) <= SAME_BUILDING_M
  );
}

/** One line per topic anyone answered, on what most people said. */
export function summarise(reports: BuildingReport[]): TopicSummary[] {
  return TOPICS.flatMap((topic) => {
    const scores = reports.flatMap((report) => report.answers[topic] ?? []);
    if (!scores.length) return [];
    // A split goes to the worse answer: water that fails for half fails.
    const worstFirst: Score[] = [0, 1, 2];
    const votes = worstFirst.map((score) => scores.filter((given) => given === score).length);
    const score = worstFirst[votes.indexOf(Math.max(...votes))];
    return [{ topic, score, count: scores.length }];
  });
}
