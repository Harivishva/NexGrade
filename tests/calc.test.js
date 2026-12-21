// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { GRADE_POINTS, weightedAverage, planTarget, formatGpa } = require('../js/calc.js');

const plan = (currentCgpa, currentCredits, targetCgpa, futureCredits) =>
  planTarget({ currentCgpa, currentCredits, targetCgpa, futureCredits });

test('F and N earn zero points', () => {
  assert.equal(GRADE_POINTS.F, 0);
  assert.equal(GRADE_POINTS.N, 0);
});

test('a failed course still counts in the credit total', () => {
  const gpa = weightedAverage([
    { credits: 4, points: GRADE_POINTS.S },
    { credits: 4, points: GRADE_POINTS.F }
  ]);
  assert.equal(gpa, 5);
});

test('averages are weighted by credits, including half credits', () => {
  assert.equal(weightedAverage([{ credits: 4, points: 10 }, { credits: 3, points: 9 }, { credits: 4, points: 8 }]), 9);
  assert.equal(weightedAverage([{ credits: 1.5, points: 10 }, { credits: 4.5, points: 6 }]), 7);
});

test('no credits gives null rather than a 0.00 GPA', () => {
  assert.equal(weightedAverage([]), null);
  assert.equal(weightedAverage([{ credits: 0, points: 10 }]), null);
});

test('display values round half-way cases up', () => {
  assert.equal(formatGpa(9.2), '9.20');
  assert.equal(formatGpa(8.345), '8.35');
  assert.equal(formatGpa(1.005), '1.01');
});

test('planner reports a reachable target', () => {
  assert.deepEqual(plan(8.5, 60, 8.64, 24), { status: 'reachable', requiredGpa: 8.99, bestCgpa: 8.92 });
});

test('planner works for a student with no completed credits', () => {
  const result = plan(0, 0, 9, 24);
  assert.equal(result.status, 'reachable');
  assert.equal(result.requiredGpa, 9);
});

test('needing exactly 10 is reachable despite floating-point noise', () => {
  const result = plan(8.2, 60, 8.65, 20);
  assert.equal(result.status, 'reachable');
  assert.equal(result.requiredGpa, 10);
});

test('planner reports impossible targets with the best reachable CGPA', () => {
  const result = plan(5, 100, 9.5, 20);
  assert.equal(result.status, 'impossible');
  assert.equal(result.bestCgpa, 5.83);
});

test('planner separates secured targets from ones to maintain', () => {
  assert.equal(plan(9.5, 60, 9, 24).status, 'maintain');
  assert.equal(plan(9, 60, 9, 24).status, 'maintain');
  assert.equal(plan(9.5, 140, 7, 20).status, 'secured');
  assert.equal(plan(9.5, 140, 7, 20).requiredGpa, 0);
});

test('the rounded requirement always reaches the target', () => {
  for (let current = 500; current <= 1000; current += 25) {
    for (let credits = 0; credits <= 140; credits += 20) {
      for (let target = 500; target <= 1000; target += 5) {
        const result = plan(current / 100, credits, target / 100, 24);
        if (result.status === 'impossible') continue;
        assert.ok(result.requiredGpa <= 10);
        const final = (current / 100 * credits + result.requiredGpa * 24) / (credits + 24);
        assert.ok(final >= target / 100 - 1e-8, `${current} ${credits} ${target}`);
      }
    }
  }
});
