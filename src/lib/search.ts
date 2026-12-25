import {useMemo} from "react";

export function parseSearchQuery(query: string): SearchTerm[] {
    const terms: SearchTerm[] = [];
    const regex = /(-?\w+):"([^"]+)"|(-?\w+):(\S+)|"([^"]+)"|(\S+)/g;
    let match;

    query = query.toLowerCase();

    // Ensure we close any unclosed quotes, to be more resilient when we have a
    // partial query that the user is in the middle of typing.
    const quoteCount = (query.match(/"/g) ?? []).length;
    if (quoteCount % 2 !== 0) {
        query += '"';
    }

    while ((match = regex.exec(query)) !== null) {
        let term: SearchTerm;
        if (match[1] && match[2]) {
            term = {operator: match[1], value: match[2]}; // operator with quoted value
        } else if (match[3] && match[4]) {
            term = {operator: match[3], value: match[4]}; // operator with unquoted value
        } else if (match[5]) {
            term = {value: match[5]}; //quoted value without operator
        } else {
            term = {value: match[6]}; //bare word without operator
        }
        if (term.operator?.startsWith("-")) {
            term.operator = term.operator.slice(1);
            term.negated = true;
        }
        terms.push(term);
    }

    return terms;
}

export function useSearchFilter<T>(
    items: readonly T[],
    search: string,
    createPredicate: (query: string) => (item: T) => boolean
): readonly T[] {
    const searchPredicate = useMemo(
        () => (search.trim() ? createPredicate(search) : undefined),
        [search, createPredicate]
    );
    return useMemo(
        () => (searchPredicate ? items.filter(searchPredicate) : items),
        [items, searchPredicate]
    );
}

export type SearchTerm = {
    operator?: string; // missing if there's no operator
    value: string;
    negated?: boolean;
};
