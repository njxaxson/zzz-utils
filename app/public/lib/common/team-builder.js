/**
 * Shared team-building logic for Zenless Zone Zero
 * Generates all valid 2-3 character teams based on unit join conditions
 * 
 * Browser-compatible ES module version
 */

/**
 * Expands 'faction' join keywords into actual faction values for join validation.
 */
function expandFactionJoins(units) {
    // Every unit carries its faction, whether or not it joins on faction itself. [TEAM-01]
    return units.map(unit => {
        if (!unit.faction) return unit;
        return {
            ...unit,
            join: unit.join?.map(j => j === 'faction' ? unit.faction : j) ?? unit.join,
            tags: [...unit.tags, unit.faction]
        };
    });
}

/**
 * Checks whether every unit's join conditions are mutually satisfied.
 * Accepts 2 or 3 units as arguments.
 */
export function isValidTeam(...units) {
    const expanded = expandFactionJoins(units);
    return expanded.every(unit => {
        const teammates = expanded.filter(u => u.id !== unit.id);
        return teammates.some(t => unit.join.some(tag => t.tags.includes(tag)));
    });
}

/**
 * One-way join: does `teammate` alone switch on `unit`'s Additional Ability?
 */
export function joinsOn(unit, teammate) {
    const [u, t] = expandFactionJoins([unit, teammate]);
    return u.join.some(tag => t.tags.includes(tag));
}

/**
 * Generates all valid team combinations from a list of units.
 * A team is valid if each unit's "join" conditions are met by at least one teammate.
 * 
 * @param {Array} units - Array of unit objects with id, name, tags, and join properties
 * @returns {Object} Map of team label strings to team arrays
 */
export function getTeams(units) {
    let permutations = {};
    
    for (const unitA of units) {
        for (const unitB of units) {
            if (unitA.id === unitB.id) continue;
            
            if (isValidTeam(unitA, unitB)) {
                const key = [unitA.id, unitB.id].sort().join('|');
                permutations[key] = [unitA, unitB];
            }
            
            for (const unitC of units) {
                if (unitA.id === unitC.id || unitB.id === unitC.id) continue;
                
                if (isValidTeam(unitA, unitB, unitC)) {
                    const key = [unitA.id, unitB.id, unitC.id].sort().join('|');
                    permutations[key] = [unitA, unitB, unitC];
                }
            }
        }
    }

    let teams = {};
    
    for (const id in permutations) {
        const team = permutations[id];
        sortTeamByRole(team);
        const label = getTeamLabel(team);
        teams[label] = team;
    }
    
    return teams;
}

/**
 * Sorts a team array in-place by role order, then by name within the same role.
 * Order: stun, anomaly, attack, rupture, armorer, defense, support
 */
export const ROLE_ORDER = ["stun", "anomaly", "attack", "rupture", "armorer", "defense", "support"];

export function sortTeamByRole(team) {
    team.sort((a, b) => {
        const roleA = a.tags.find(t => ROLE_ORDER.indexOf(t) != -1);
        const roleB = b.tags.find(t => ROLE_ORDER.indexOf(t) != -1);
        const compare = ROLE_ORDER.indexOf(roleA) - ROLE_ORDER.indexOf(roleB);
        return compare == 0
            ? a.name.localeCompare(b.name)
            : compare;
    });
    return team;
}

/**
 * Returns the canonical label for a team (assumes team is already sorted).
 */
export function getTeamLabel(team) {
    return team.map(unit => unit.name).join(" / ");
}

/**
 * Checks if two teams share any units (based on unit.id)
 */
export function teamsOverlap(team1, team2) {
    const ids1 = new Set(team1.map(u => u.id));
    for (const unit of team2) {
        if (ids1.has(unit.id)) return true;
    }
    return false;
}

/**
 * Extends 2-person teams with universal units to create additional 3-person teams.
 * Universal units can join ANY team regardless of normal join conditions.
 * 
 * @param {Object} twoCharTeams - Map of label -> 2-person team arrays
 * @param {Object} threeCharTeams - Map of label -> 3-person team arrays (will be modified)
 * @param {Array} universalUnits - Array of unit objects that can join any team
 * @returns {number} Number of new teams created
 */
export function extendTeamsWithUniversalUnits(twoCharTeams, threeCharTeams, universalUnits) {
    let extendedCount = 0;
    
    for (const label in twoCharTeams) {
        const team = twoCharTeams[label];
        const teamUnitIds = new Set(team.map(u => u.id));
        
        for (const universalUnit of universalUnits) {
            if (teamUnitIds.has(universalUnit.id)) continue;
            
            // Create extended team with proper role-based sorting
            const extendedTeam = [...team, universalUnit];
            sortTeamByRole(extendedTeam);
            const extendedLabel = getTeamLabel(extendedTeam);
            
            // Only add if this team doesn't already exist
            if (!threeCharTeams[extendedLabel]) {
                threeCharTeams[extendedLabel] = extendedTeam;
                extendedCount++;
            }
        }
    }
    
    return extendedCount;
}

// Rank band tolerance: two teams closer than this share a rank (display and exact-tie order;
// allocations are ordered by total [BUCK-03]), because the engine is calibrated to about a
// point, not a tenth of one. Ratio-based so it keeps
// its meaning as scores drift upward; the floor stops it collapsing on low-scoring matchups.
// Calibrated-scale values, derived from real Thrall & Sobek cases — re-check them before
// re-tuning, not just bucketing TEST 5's shape assertions. [BUCK-01]
export const RANK_BAND_RATIO = 0.02;
export const RANK_BAND_FLOOR = 5;

export function rankBandEpsilon(score) {
    return Math.max(Math.abs(score) * RANK_BAND_RATIO, RANK_BAND_FLOOR);
}

/**
 * Assigns equivalence-class ranks (1 = best band) to a list sorted by score descending.
 * Rank increments only when a score falls more than epsilon below the band LEADER, not the
 * previous team — that's what stops a long shallow gradient of near-equal scores from
 * chaining into one band. Mutates `rank` on each entry and returns the list.
 *
 * @param {Array} teams - Array of {score, ...}, sorted by score descending
 */
export function assignBandedRanks(teams) {
    let rank = 0;
    let bandLeader = null;
    for (const t of teams) {
        if (bandLeader === null || t.score < bandLeader - rankBandEpsilon(bandLeader)) {
            rank++;
            bandLeader = t.score;
        }
        t.rank = rank;
    }
    return teams;
}

// How many of the best allocations the search returns: the page shows 25, and the CLI filters
// after solving, so it keeps headroom. [BUCK-04]
export const COMBINATION_TOP_K = 100;

/**
 * Finds the best `topK` combinations of 3 teams (one per boss) with no shared units, highest
 * calibrated total first. [BUCK-03]
 *
 * Exact, not a cut: every team on every list is eligible. Each list is walked best-first, and a
 * loop stops once even the best teams still ahead of it cannot beat the K-th best total found so
 * far, because every later team scores no higher. [BUCK-04]
 *
 * @param {Object} viableTeamsByBoss - Map of boss name -> array of {label, team, score}
 * @param {Array} bossNames - Array of 3 boss names in order
 * @param {number} [topK] - How many combinations to return
 * @returns {Array} Sorted array of valid combinations
 */
export function findExclusiveCombinations(viableTeamsByBoss, bossNames, topK = COMBINATION_TOP_K) {
    const lists = bossNames.map(name => [...(viableTeamsByBoss[name] || [])].sort((a, b) => b.score - a.score));
    // Ranks are epsilon-banded equivalence classes (1 = best band), not raw list indices: teams
    // within noise of each other share a rank. Shown in output; breaks exact total ties.
    lists.forEach(assignBandedRanks);
    if (lists.some(list => list.length === 0)) return [];
    const [teams0, teams1, teams2] = lists;
    const best1 = teams1[0].score, best2 = teams2[0].score;

    // Kept ascending by total, so `kept[0]` is the K-th best once the list is full.
    const kept = [];
    const floor = () => (kept.length < topK ? -Infinity : kept[0].totalScore);
    const keep = combo => {
        if (kept.length >= topK) kept.shift();
        let i = kept.findIndex(c => c.totalScore > combo.totalScore);
        if (i < 0) i = kept.length;
        kept.splice(i, 0, combo);
    };

    for (const t0 of teams0) {
        if (t0.score + best1 + best2 <= floor()) break;
        for (const t1 of teams1) {
            if (t0.score + t1.score + best2 <= floor()) break;
            if (teamsOverlap(t0.team, t1.team)) continue;
            for (const t2 of teams2) {
                const totalScore = t0.score + t1.score + t2.score;
                if (totalScore <= floor()) break;
                if (teamsOverlap(t0.team, t2.team) || teamsOverlap(t1.team, t2.team)) continue;

                const ranks = [t0.rank, t1.rank, t2.rank];
                const rankSum = ranks.reduce((a, b) => a + b, 0);
                const maxRank = Math.max(...ranks);
                keep({
                    totalScore,
                    priority: maxRank * 100 + rankSum,
                    rankSum,
                    maxRank,
                    assignments: [
                        { boss: bossNames[0], team: t0.team, label: t0.label, score: t0.score, rank: t0.rank, lenient: !!t0.lenient, unscorable: !!t0.unscorable },
                        { boss: bossNames[1], team: t1.team, label: t1.label, score: t1.score, rank: t1.rank, lenient: !!t1.lenient, unscorable: !!t1.unscorable },
                        { boss: bossNames[2], team: t2.team, label: t2.label, score: t2.score, rank: t2.rank, lenient: !!t2.lenient, unscorable: !!t2.unscorable }
                    ]
                });
            }
        }
    }

    // Highest calibrated total first; rank priority only breaks exact ties. [BUCK-03]
    return kept.sort((a, b) => (a.totalScore !== b.totalScore ? b.totalScore - a.totalScore : a.priority - b.priority));
}

