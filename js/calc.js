/**
 * NexGrade - Pure GPA calculations (no DOM access).
 * Loaded as a plain script in the browser and via require() in tests/.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NexCalc = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_GPA = 10;

  // Absorbs binary floating-point noise such as 10.000000000000004.
  const EPSILON = 1e-9;

  // VIT Academic Regulations 5.0, Table 4. F and N earn zero points, but their
  // credits still count in the total (section 9.10).
  const GRADE_POINTS = { S: 10, A: 9, B: 8, C: 7, D: 6, E: 5, F: 0, N: 0 };

  /**
   * Credit-weighted average of [{ credits, points }].
   * Returns null when there are no credits to average.
   */
  function weightedAverage(items) {
    let credits = 0;
    let points = 0;
    for (const item of items) {
      credits += item.credits;
      points += item.credits * item.points;
    }
    return credits > 0 ? points / credits : null;
  }

  /**
   * GPA needed over futureCredits to move from currentCgpa to targetCgpa.
   * status:
   *   'impossible' - more than 10.0 would be needed (see bestCgpa)
   *   'secured'    - the target holds whatever happens next
   *   'maintain'   - already at or above the target, but it can still be lost
   *   'reachable'  - the target needs requiredGpa
   */
  function planTarget({ currentCgpa, currentCredits, targetCgpa, futureCredits }) {
    const totalCredits = currentCredits + futureCredits;
    const earned = currentCgpa * currentCredits;
    const exact = (targetCgpa * totalCredits - earned) / futureCredits;

    let status = 'reachable';
    if (exact > MAX_GPA + EPSILON) status = 'impossible';
    else if (exact <= EPSILON) status = 'secured';
    else if (currentCredits > 0 && currentCgpa >= targetCgpa) status = 'maintain';

    return {
      status,
      // Rounded up: a minimum rounded down would miss the target.
      requiredGpa: Math.max(0, Math.ceil((exact - EPSILON) * 100) / 100),
      // Rounded down: never promise more than is reachable.
      bestCgpa: Math.floor(((earned + MAX_GPA * futureCredits) / totalCredits + EPSILON) * 100) / 100
    };
  }

  /** Two-decimal display value; half-way cases round up despite float noise. */
  function formatGpa(value) {
    return (Math.round((value + EPSILON) * 100) / 100).toFixed(2);
  }

  return { MAX_GPA, GRADE_POINTS, weightedAverage, planTarget, formatGpa };
});
