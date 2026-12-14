export function pluralize(
    count: number,
    singular: string,
    plural: string = `${singular}s`
): string {
    return count === 1 ? singular : plural;
}

export function formatByteSize(bytes: number): string {
    if (bytes > 5120) {
        return `${(bytes / 1024).toLocaleString(undefined, {
            maximumFractionDigits: 1,
        })} KB`;
    }
    return `${bytes.toLocaleString()} ${pluralize(bytes, "byte")}`;
}

export function stringToArrayBuffer(config: string): ArrayBufferLike {
    return new TextEncoder().encode(config).buffer;
}

export function arrayBufferToString(buffer: ArrayBuffer): string {
    return new TextDecoder().decode(buffer);
}

export function replacePlaceholders(
    str: string,
    replacements: {[key: string]: number | string | boolean}
): string {
    for (const [key, value] of Object.entries(replacements)) {
        const replacement =
            typeof value === "boolean"
                ? value
                    ? "TRUE"
                    : "FALSE"
                : value.toString();
        str = str.replaceAll(`{${key}}`, replacement);
    }
    return str;
}
