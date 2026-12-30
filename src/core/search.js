/**
 * Keyword search over the hub.
 *
 * `list_skills` returns every skill, which is ~2k tokens for a 170-skill hub.
 * `search_skills` lets an agent pay for only the handful it is asking about.
 *
 * Ranking is deliberately simple and explainable:
 *   exact name (100) > name prefix (60) > name substring (40) > description (20)
 *   then +10 per term found in the name, +3 per term found in the description.
 * Ties are alphabetical, so the same query always returns the same order.
 */

export const DEFAULT_LIMIT = 5;
export const MAX_LIMIT = 20;

/**
 * @param {{ name: string, description?: string }[]} skills
 * @param {string} query
 * @param {{ limit?: number }} [options]
 * @returns {typeof skills}
 */
export function searchSkills(skills, query, options = {}) {
  const text = String(query ?? '')
    .trim()
    .toLowerCase();
  if (!text) return [];

  const requested = Number(options.limit);
  const limit = Number.isFinite(requested) && requested > 0 ? Math.min(MAX_LIMIT, Math.round(requested)) : DEFAULT_LIMIT;
  const terms = text.split(/\s+/).filter(Boolean);

  /** @type {{ skill: any, score: number }[]} */
  const matches = [];
  for (const skill of skills) {
    const name = String(skill.name ?? '').toLowerCase();
    const description = String(skill.description ?? '').toLowerCase();

    let score = 0;
    if (name === text) score += 100;
    else if (name.startsWith(text)) score += 60;
    else if (name.includes(text)) score += 40;
    if (description.includes(text)) score += 20;

    for (const term of terms) {
      if (name.includes(term)) score += 10;
      else if (description.includes(term)) score += 3;
    }

    if (score > 0) matches.push({ skill, score });
  }

  matches.sort((a, b) => b.score - a.score || String(a.skill.name).localeCompare(String(b.skill.name)));
  return matches.slice(0, limit).map((match) => match.skill);
}
