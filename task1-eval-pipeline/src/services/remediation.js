/**
 * decideRemediation(scores, thresholds) -> string[]
 * Flags a practice module for each dimension scoring BELOW its threshold.
 * Lower score = weaker performance = needs practice.
 * filler_words has no threshold in the payload; defaults to 5.
 */
function decideRemediation(scores, thresholds = {}) {
  const modules = [];

  if (scores.pacing < (thresholds.pacing ?? 5)) {
    modules.push('Pacing Practice');
  }
  if (scores.knowledge < (thresholds.knowledge ?? 5)) {
    modules.push('Structure Practice');
  }
  if (scores.filler_words < (thresholds.filler_words ?? 5)) {
    modules.push('Filler Word Practice');
  }

  return modules;
}

module.exports = { decideRemediation };
