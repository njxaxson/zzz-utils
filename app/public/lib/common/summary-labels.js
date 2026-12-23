/**
 * The buff and debuff keys the Character Summary renders, in display order. release-check.mjs
 * compares units.json against these, so a new key is either labelled or listed as hidden.
 */

export const BUFF_LABELS = {
    atk: 'Attack', buildup: 'Anomaly Buildup', ap: 'Anomaly Proficiency', am: 'Anomaly Mastery',
    aftershock: 'Aftershock', abloom: 'Abloom', chain: 'Chain Attacks', chains: 'Chain Attacks',
    ultimates: 'Ultimates', laceration: 'Laceration', anomaly: 'Anomaly Damage', sheer: 'Sheer Damage',
    def: 'DEF', pen: 'PEN', 'stun-multiplier': 'Stun Multiplier', cr: 'Crit Rate', cd: 'Crit Damage',
    dmg: 'General Damage', disorders: 'Disorders', vortex: 'Vortex', 'anomaly-crit': 'Anomaly Crit'
};

/** Keys written `<key>:<element>`. Plain `<element>` keys are element damage buffs. */
export const ELEMENT_ANOMALY_LABELS = { 'anomaly-crit': 'Anomaly Crit', anomaly: 'Anomaly Damage' };

/** Plain `<element>` debuff keys are element defense shred. */
export const DEBUFF_LABELS = {
    defense: 'Defense Shred', recovery: 'Delayed Stun Recovery', dmg: 'General Damage Taken'
};

/** Keys deliberately not shown, as `buffs.<key>` or `debuffs.<key>`. */
export const HIDDEN_KEYS = [];
