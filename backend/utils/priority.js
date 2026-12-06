// Priorities are stored as words, which sort alphabetically ("normal" before "critical").
// priorityRank stores the same priority as a number so admin lists can put the most urgent first.
const PRIORITY_RANK = { low: 0, normal: 1, high: 2, critical: 3 };

const rankOf = (priority) => PRIORITY_RANK[priority] ?? PRIORITY_RANK.normal;

module.exports = { PRIORITY_RANK, rankOf };
