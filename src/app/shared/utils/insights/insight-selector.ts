import { INSIGHT_CONFIG } from './insight.config';
import { Insight, InsightInput } from './insight.models';
import { buildInsightContext } from './insight-context';
import { FACT_RULES, fillerRule, headlineRule } from './insight-rules';
import { pickFunFact } from './fun-facts';

const byScore = (a: Insight, b: Insight) => b.score - a.score;

/**
 * Wählt die Texte für die Infokarte aus:
 * Überschrift, alle Pflichtfakten, die besten übrigen Fakten bis zum Limit,
 * bei wenig Inhalt ein Lückenfüller und wenn Platz ist ein Fun Fact.
 */
export function buildInsights(input: InsightInput): Insight[] {
  const ctx = buildInsightContext(input);
  if (!ctx) {
    return [];
  }
  const { maxFacts, minFactsBeforeFiller, maxItemsForFunFact } = INSIGHT_CONFIG.selection;

  const facts = FACT_RULES.map((rule) => rule(ctx)).filter((fact): fact is Insight => !!fact);
  const mandatory = facts.filter((fact) => fact.mandatory).sort(byScore);
  const optional = facts.filter((fact) => !fact.mandatory).sort(byScore);
  const selected = [...mandatory, ...optional.slice(0, Math.max(0, maxFacts - mandatory.length))];

  if (selected.length < minFactsBeforeFiller) {
    const filler = fillerRule(ctx);
    if (filler) {
      selected.push(filler);
    }
  }

  // Warnungen und Glätte zuerst, sonst nach Wichtigkeit
  selected.sort((a, b) => Number(!!b.caution) - Number(!!a.caution) || byScore(a, b));

  if (selected.length < maxItemsForFunFact) {
    const funFact = pickFunFact(ctx);
    if (funFact) {
      selected.push(funFact);
    }
  }

  const headline = headlineRule(ctx);
  return headline ? [headline, ...selected] : selected;
}
