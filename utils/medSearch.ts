/**
 * Búsqueda de medicamentos: normaliza texto, tolera errores de dedo y
 * traduce nombres genéricos en español a la raíz en inglés que usa la FDA.
 */

export const normalize = (text: string) =>
    text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Distancia de edición (Damerau-Levenshtein, transposición adyacente). */
export const editDistance = (a: string, b: string): number => {
    const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
        Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
        }
    }
    return d[a.length][b.length];
};

/**
 * Puntaje de coincidencia de un texto contra la búsqueda (más alto = mejor, 0 = no coincide).
 * 3: empieza igual · 2: contiene · 1: parecido con errores de dedo (4+ letras).
 */
export const matchScore = (candidate: string, query: string): number => {
    const c = normalize(candidate);
    const q = normalize(query);
    if (!q) return 0;
    if (c.startsWith(q)) return 3;
    if (c.includes(q)) return 2;
    if (q.length < 4) return 0;
    const allowed = q.length >= 7 ? 2 : 1;
    return c.split(/[\s/(),+-]+/).some(word =>
        word.length >= q.length - 1 &&
        // Se prueba el prefijo de la palabra con una letra de más o de menos,
        // para tolerar una letra omitida o sobrante ("eliqis" → Eliquis).
        [q.length - 1, q.length, q.length + 1].some(n =>
            editDistance(word.slice(0, n), q) <= allowed)) ? 1 : 0;
};

/** Nombres que no se traducen con reglas sencillas. */
const SPANISH_TO_ENGLISH: Record<string, string> = {
    'acido acetilsalicilico': 'aspirin',
    'aspirina': 'aspirin',
    'paracetamol': 'acetaminophen',
    'levotiroxina': 'levothyroxine',
    'teofilina': 'theophylline',
    'morfina': 'morphine',
    'fentanilo': 'fentanyl',
    'tramadol': 'tramadol',
    'salbutamol': 'albuterol',
    'adrenalina': 'epinephrine',
    'noradrenalina': 'norepinephrine',
    'acido valproico': 'valproic',
    'acido folico': 'folic',
    'hierro': 'ferrous',
    'fenitoina': 'phenytoin',
    'fenobarbital': 'phenobarbital',
    'hidroclorotiazida': 'hydrochlorothiazide',
    'hidrocortisona': 'hydrocortisone',
    'hidralazina': 'hydralazine',
    'hidroxicloroquina': 'hydroxychloroquine',
};

/**
 * Raíz en inglés para buscar en la FDA con comodín.
 * metformina → metformin · furosemida → furosemid · espironolactona → spironolacton
 */
export const englishStem = (query: string): string => {
    const q = normalize(query);
    for (const [es, en] of Object.entries(SPANISH_TO_ENGLISH)) {
        if (q === es || (q.length >= 4 && es.startsWith(q))) return en;
    }
    let s = q.split(/\s+/)[0];
    s = s.replace(/^es(?=[ptc])/, 's')      // espironolactona, estreptomicina
        .replace(/cilina/, 'cillin')         // amoxicilina, ampicilina
        .replace(/^hidro/, 'hydro');         // hidromorfona
    // Quitar la vocal final en español para que el comodín alcance -in/-ine/-ide/-one/-ate.
    if (s.length > 5) s = s.replace(/[aoe]$/, '');
    return s;
};

/** Parte de la consulta para la FDA: busca en nombre genérico y comercial. */
export const fdaSearchClause = (query: string): string => {
    const terms = Array.from(new Set([normalize(query).split(/\s+/)[0], englishStem(query)]))
        .map(t => t.replace(/[^a-z0-9]/g, ''))
        .filter(t => t.length >= 3);
    return terms
        .flatMap(t => [`openfda.generic_name:${t}*`, `openfda.brand_name:${t}*`])
        .join('+');
};
