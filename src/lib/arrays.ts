/** Index of the first entry >= value in a sorted array, or the array's length. */
export function lowerBound(values: ArrayLike<number>, value: number): number {
    let low = 0;
    let high = values.length;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (values[middle] < value) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
}
