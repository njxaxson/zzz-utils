/**
 * Roster Sharing Utilities
 * Encodes and decodes roster state for URL sharing
 * Uses differential encoding (only stores changes from defaults) + compression
 */

// Compression uses pako (loaded from CDN in HTML); falls back to uncompressed encoding
// if pako isn't available.

// Limited S-ranks default to NOT owned, everything else defaults to owned. Pyrois is
// excluded (defaults not-owned like other limited S-ranks) since he's story-gated and
// older shared links predate him.
function getDefaultOwned(unit) {
    return unit.rank === 'A' || (unit.rank === 'S' && !unit.limited && !(unit.acquisition ?? []).includes('story')); 
}

// FLEX compatibility from units.json: 0 can't be marked, 1 warns, 2 ok, 3 pre-selected when owned.
export function getFlexWeight(unit) {
    return unit?.flex ?? 0;
}

export function getDefaultUniversal(unit) {
    return getFlexWeight(unit) === 3;
}

// Encode roster state as "owned_limited|not_owned_others|universal", pako-compressed
// and base64url-encoded.
export function encodeRoster(unitStates, allUnits) {
    const ownedLimited = [];      // Limited S-ranks that ARE owned (non-default)
    const notOwnedOthers = [];    // Non-limited units that are NOT owned (non-default)
    const universal = [];          // Owned units whose FLEX state differs from the default
    
    for (const unit of allUnits) {
        const state = unitStates[unit.id];
        if (!state) continue;
        
        const defaultOwned = getDefaultOwned(unit);
        const defaultUniversal = getDefaultUniversal(unit);
        
        // Track non-default ownership
        if (state.owned && !defaultOwned) {
            // Limited S-rank that IS owned (non-default)
            ownedLimited.push(unit.id);
        } else if (!state.owned && defaultOwned) {
            // Non-limited unit that is NOT owned (non-default)
            notOwnedOthers.push(unit.id);
        }
        
        if (state.owned && !!state.universal !== defaultUniversal) {
            universal.push(unit.id);
        }
    }
    
    // Build the delta string
    const deltaString = [
        ownedLimited.join(','),
        notOwnedOthers.join(','),
        universal.join(',')
    ].join('|');
    
    // If everything is default, return empty string
    if (deltaString === '||') {
        return '';
    }
    
    // Try to compress with pako if available
    if (typeof pako !== 'undefined') {
        try {
            const compressed = pako.deflate(deltaString);
            return base64UrlEncode(compressed);
        } catch (e) {
            console.warn('Compression failed, using uncompressed:', e);
        }
    }
    
    // Fallback: just base64url encode the string
    return 'u_' + base64UrlEncode(new TextEncoder().encode(deltaString));
}

// Decode a roster string back into a unitId -> { owned, universal } map.
export function decodeRoster(encoded, allUnits) {
    if (!encoded) {
        return null;
    }
    
    let deltaString;
    
    try {
        if (encoded.startsWith('u_')) {
            // Uncompressed format
            const bytes = base64UrlDecode(encoded.slice(2));
            deltaString = new TextDecoder().decode(bytes);
        } else {
            // Compressed format
            if (typeof pako === 'undefined') {
                console.error('Pako not loaded, cannot decompress roster');
                return null;
            }
            const compressed = base64UrlDecode(encoded);
            deltaString = pako.inflate(compressed, { to: 'string' });
        }
    } catch (e) {
        console.error('Failed to decode roster:', e);
        return null;
    }
    
    // Parse the delta string
    const [ownedLimitedStr, notOwnedOthersStr, universalStr] = deltaString.split('|');
    
    const ownedLimited = new Set(ownedLimitedStr ? ownedLimitedStr.split(',').filter(Boolean) : []);
    const notOwnedOthers = new Set(notOwnedOthersStr ? notOwnedOthersStr.split(',').filter(Boolean) : []);
    const universalSet = new Set(universalStr ? universalStr.split(',').filter(Boolean) : []);
    
    // Build the unit states starting from defaults
    const unitStates = {};
    
    for (const unit of allUnits) {
        const defaultOwned = getDefaultOwned(unit);
        const defaultUniversal = getDefaultUniversal(unit);
        let owned = defaultOwned;
        
        // Apply deltas
        if (ownedLimited.has(unit.id)) {
            owned = true;  // Limited S-rank that IS owned
        }
        if (notOwnedOthers.has(unit.id)) {
            owned = false; // Non-limited that is NOT owned
        }
        // A listed unit flips its default; only owned units carry FLEX.
        const universal = owned && (defaultUniversal !== universalSet.has(unit.id));
        
        unitStates[unit.id] = { owned, universal };
    }
    
    return unitStates;
}

// Base64URL encode (URL-safe base64 without padding).
function base64UrlEncode(bytes) {
    // Convert Uint8Array to regular array for btoa
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}

// Base64URL decode.
function base64UrlDecode(str) {
    // Restore standard base64
    let base64 = str
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    
    // Add padding if needed
    while (base64.length % 4) {
        base64 += '=';
    }
    
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

// Get the roster parameter from the current URL.
export function getRosterFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('roster');
}

// Check if we're in shared roster mode (URL has roster parameter).
export function isSharedRosterMode() {
    return getRosterFromUrl() !== null;
}

// Build a shareable URL with the current roster encoded as the `roster` param.
export function generateShareUrl(unitStates, allUnits) {
    const encoded = encodeRoster(unitStates, allUnits);
    
    // Build URL from current location without existing roster param
    const url = new URL(window.location.href);
    url.search = ''; // Clear existing params
    
    if (encoded) {
        url.searchParams.set('roster', encoded);
    }
    
    return url.toString();
}

// Boss Sharing (for Deadly Assault page)

// Comma-separated boss IDs — no compression needed since boss lists are small.
export function encodeBosses(bossIds) {
    if (!bossIds || bossIds.length === 0) {
        return '';
    }
    return bossIds.join(',');
}

// Decode boss IDs from the URL, dropping any not in allBosses; null if none remain.
export function decodeBosses(encoded, allBosses) {
    if (!encoded) {
        return null;
    }
    
    const bossIds = encoded.split(',').filter(Boolean);
    
    // Validate that all IDs exist in the boss list
    const validBossIds = allBosses.map(b => b.id);
    const validatedIds = bossIds.filter(id => validBossIds.includes(id));
    
    return validatedIds.length > 0 ? validatedIds : null;
}

// Get the bosses parameter from the current URL.
export function getBossesFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('bosses');
}

// Check if we're in shared bosses mode (URL has bosses parameter).
export function isSharedBossesMode() {
    return getBossesFromUrl() !== null;
}

// Build a shareable URL with roster, bosses, and boss variations encoded (Deadly Assault page).
export function generateShareUrlWithBosses(unitStates, allUnits, bossIds, bossVariations, planPicks = null) {
    const encodedRoster = encodeRoster(unitStates, allUnits);
    const encodedBosses = encodeBosses(bossIds);
    const encodedVariations = bossVariations ? encodeBossVariations(bossVariations) : '';
    const encodedPlan = planPicks ? encodePlan(planPicks, bossIds) : '';
    
    // Build URL from current location without existing params
    const url = new URL(window.location.href);
    url.search = ''; // Clear existing params
    
    if (encodedRoster) {
        url.searchParams.set('roster', encodedRoster);
    }
    
    if (encodedBosses) {
        url.searchParams.set('bosses', encodedBosses);
    }

    if (encodedVariations) {
        url.searchParams.set('bossVariants', encodedVariations);
    }

    if (encodedPlan) {
        url.searchParams.set('plan', encodedPlan);
    }
    
    return url.toString();
}

// Encode non-default boss variations as comma-separated "bossId:variationId" pairs.
export function encodeBossVariations(bossVariations) {
    if (!bossVariations) return '';
    return Object.entries(bossVariations)
        .filter(([, v]) => v)
        .map(([id, v]) => `${id}:${v}`)
        .join(',');
}

// Decode "bossId:variationId" pairs from the URL, dropping any that fail validation.
export function decodeBossVariations(encoded, allBosses) {
    if (!encoded) return {};
    const result = {};
    const pairs = encoded.split(',').filter(Boolean);
    for (const pair of pairs) {
        const colonIdx = pair.indexOf(':');
        if (colonIdx < 0) continue;
        const bossId = pair.slice(0, colonIdx).trim();
        const variationId = pair.slice(colonIdx + 1).trim();
        const boss = allBosses.find(b => b.id === bossId);
        if (boss && boss.variations?.[variationId]) {
            result[bossId] = variationId;
        }
    }
    return result;
}

// Get the bossVariants parameter from the current URL.
export function getBossVariationsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('bossVariants');
}

// Custom Deadly Assault plan: "bossId:unitId.unitId,bossId:unitId". Only the given (selected)
// bosses are written, and only when they have picks. Old links carry no `plan` parameter.
export function encodePlan(picks, bossIds) {
    if (!picks) return '';
    return bossIds
        .filter(id => picks[id]?.length > 0)
        .map(id => `${id}:${picks[id].join('.')}`)
        .join(',');
}

// Decode a plan parameter into `{ bossId: unitId[] }`. Entries for unknown bosses or agents are
// dropped, as with boss variations; the caller sanitises against the live unit list.
export function decodePlan(encoded, allBosses) {
    const picks = {};
    if (!encoded) return picks;
    for (const pair of encoded.split(',').filter(Boolean)) {
        const colonIdx = pair.indexOf(':');
        if (colonIdx < 0) continue;
        const bossId = pair.slice(0, colonIdx).trim();
        if (!allBosses.some(b => b.id === bossId)) continue;
        const ids = pair.slice(colonIdx + 1).split('.').map(s => s.trim()).filter(Boolean);
        if (ids.length > 0) picks[bossId] = ids;
    }
    return picks;
}

// Get the plan parameter from the current URL.
export function getPlanFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('plan');
}

// Share a link: native share sheet on phones, clipboard elsewhere.
// Returns 'shared' | 'copied' | 'cancelled' | 'failed'.
export async function shareLink(url, { title }) {
    const isPhone = window.matchMedia?.('(pointer: coarse)').matches;
    if (isPhone && navigator.share && (!navigator.canShare || navigator.canShare({ url }))) {
        try {
            await navigator.share({ title, url });
            return 'shared';
        } catch (e) {
            if (e.name === 'AbortError') return 'cancelled';
        }
    }
    return (await copyToClipboard(url)) ? 'copied' : 'failed';
}

// Copy text to clipboard with fallback.
export async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (e) {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            return true;
        } catch (e2) {
            return false;
        } finally {
            document.body.removeChild(textarea);
        }
    }
}

