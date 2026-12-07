import {type ResourceLoadEvent} from "@/emulator/common/resource-events";

export type ResourceEventRow = (
    | {type: "group"; event: ResourceLoadEvent; count: number}
    | {type: "event"; event: ResourceLoadEvent}
) & {headerIndex: number};

/** Group consecutive visible loads by their program and source file. */
export function resourceEventRows(
    events: readonly ResourceLoadEvent[]
): ResourceEventRow[] {
    const rows: ResourceEventRow[] = [];
    let previousGroupKey: string | undefined;
    let group;
    for (const event of events) {
        const currentGroupKey = groupKey(event);
        if (currentGroupKey !== previousGroupKey) {
            group = undefined;
        }
        previousGroupKey = currentGroupKey;
        if (!group) {
            group = {
                type: "group" as const,
                event,
                count: 0,
                headerIndex: rows.length,
            };
            rows.push(group);
        }
        group.count++;
        rows.push({
            type: "event",
            event,
            headerIndex: group.headerIndex,
        });
    }
    return rows;
}

function groupKey(event: ResourceLoadEvent): string {
    return JSON.stringify([
        event.processName,
        event.isStartup,
        event.isRom
            ? "rom"
            : [
                  event.file?.volume?.creationDate,
                  event.file?.path ?? [
                      event.file?.volume?.name,
                      event.file?.refNum,
                      event.file?.fileId,
                      event.file?.name,
                  ],
              ],
    ]);
}
