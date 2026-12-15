
/**
 * UniversalSearchService
 * Service to search for medications directly from OpenFDA API
 * when they are not found in the local curated database.
 */

import { fdaSearchClause, normalize } from '../utils/medSearch';

const BASE_URL = "https://api.fda.gov/drug/label.json";

export interface OpenFDASearchResult {
    openfda: {
        brand_name?: string[];
        generic_name?: string[];
        manufacturer_name?: string[];
        product_ndc?: string[];
    };
    id: string; // generated ID or spl_id
}

export const searchOpenFDAMeds = async (query: string): Promise<OpenFDASearchResult[]> => {
    if (!query || query.length < 3) return [];

    // Busca en nombre genérico y comercial, también con la raíz en inglés
    // (metformina → metformin*). El comodín de openFDA solo funciona sin comillas.
    const searchQuery = `search=${fdaSearchClause(query)}&limit=30`;

    try {
        const response = await fetch(`${BASE_URL}?${searchQuery}`);

        if (!response.ok) {
            // 404 means no results usually
            return [];
        }

        const data = await response.json();

        if (data.results) {
            // Map to a cleaner format, filtering out entries without brand names
            // La FDA trae una etiqueta por fabricante: dejamos una por genérico + marca.
            const seen = new Set<string>();
            return data.results
                .filter((res: any) => res.openfda && (res.openfda.brand_name || res.openfda.generic_name))
                .filter((res: any) => {
                    const key = normalize(`${res.openfda.generic_name?.[0] || ''}|${res.openfda.brand_name?.[0] || ''}`);
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                })
                .slice(0, 10)
                .map((res: any) => ({
                    openfda: {
                        brand_name: res.openfda.brand_name,
                        generic_name: res.openfda.generic_name,
                        manufacturer_name: res.openfda.manufacturer_name
                    },
                    id: res.openfda.product_ndc ? res.openfda.product_ndc[0] : Math.random().toString(36).substr(2, 9)
                }));
        }

        return [];
    } catch (error) {
        console.error("OpenFDA Search Error:", error);
        return [];
    }
};
