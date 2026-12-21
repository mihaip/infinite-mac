import {fromDateString, toDateString} from "@/lib/dates";
import {
    ALL_DISKS,
    DISKS_BY_YEAR,
    FLOPPY_DISKS,
    INFINITE_HD,
    INFINITE_HD6,
    INFINITE_HD_BEOS,
    INFINITE_HD_NEXT,
    INFINITE_HDX,
    isPlaceholderDiskDef,
    isSystemDiskDef,
    SAVED_HD,
    SYSTEM_DISKS_BY_NAME,
    systemDiskName,
    THE_OUTSIDE_WORLD,
    type DiskFile,
    type EmulatorDiskDef,
    type SystemDiskDef,
} from "@/defs/disks";
import {type EmulatorConfigFlags} from "@/emulator/common/common";
import {
    emulatorHasOptionalBlueSCSI,
    emulatorSupportsResEdit,
} from "@/emulator/common/emulators";
import {
    type EmulatorSettings,
    DEFAULT_EMULATOR_SETTINGS,
} from "@/emulator/ui/settings";
import {
    MACHINES_BY_NAME,
    machineSupportsInfiniteHD,
    machineSupportedScreenSizes,
    type MachineDefRAMSize,
    type MachineDef,
    type MachineScreenSize,
    machineSupportsSavedHD,
} from "@/defs/machines";

export type RunDef = {
    machine: MachineDef;
    ramSize?: MachineDefRAMSize;
    bootFromROM?: boolean;
    screenSize: ScreenSize;
    screenScale?: number;
    disks: SystemDiskDef[];
    diskFiles: DiskFile[];
    cdromURLs: string[];
    cdromPrefetchChunks: number[][];
    diskURLs?: string[];
    diskPrefetchChunks?: number[][];
    includeInfiniteHD: boolean;
    includeSavedHD: boolean;
    includeLibrary: boolean;
    libraryDownloadURLs: string[];
    ethernetProvider?: EthernetProviderDef;
    debugFallback?: boolean; // Force non-SharedArrayBuffer mode for debugging
    debugPaused?: boolean;
    flags: EmulatorConfigFlags;
    isCustom?: boolean;
    isEmbed?: boolean;
    screenUpdateMessages?: boolean;
    screenUpdateInterval?: number;
    settings?: EmulatorSettings;
};

export type ScreenSize =
    | "auto"
    | "fullscreen"
    | "window"
    | "embed"
    | {width: number; height: number};

export type EthernetProviderDef =
    | {type: "cloudflare"; zoneName: string}
    | {type: "broadcast-channel"};

export function runDefSupportsBlueSCSI(runDef: RunDef): boolean {
    return (
        (runDef.machine.emulatorType === "DingusPPC" &&
            runDef.flags.blueSCSI === true) ||
        (runDef.machine.emulatorType === "Snow" &&
            runDef.machine.hasSCSI === true)
    );
}

export function runDefSupportsDownloadsFolder(runDef: RunDef): boolean {
    if (runDef.disks[0]?.family === "aux") {
        return false;
    }
    return (
        runDef.machine.emulatorType === "BasiliskII" ||
        runDef.machine.emulatorType === "SheepShaver" ||
        runDefSupportsBlueSCSI(runDef)
    );
}

export function runDefNeedsTheOutsideWorldDisk(runDef: RunDef): boolean {
    if (!runDefSupportsDownloadsFolder(runDef)) {
        return false;
    }
    return runDefSupportsBlueSCSI(runDef);
}

export function runDefSupportsInfiniteHD(runDef: RunDef): boolean {
    return (
        machineSupportsInfiniteHD(runDef.machine) &&
        runDef.disks[0]?.infiniteHdVariant !== "none"
    );
}

export function runDefSupportsCDROMs(runDef: RunDef): boolean {
    const type = runDef.machine.emulatorType;
    if (type === "PearPC") {
        return false;
    }
    if (type === "Snow" && !runDef.machine.hasSCSI) {
        return false;
    }
    if (runDef.disks[0]?.supportsCDROMs === false) {
        return false;
    }
    return true;
}

export function runDefSupportsFloppies(runDef: RunDef): boolean {
    return ["Snow", "Mini vMac", "BasiliskII", "SheepShaver"].includes(
        runDef.machine.emulatorType
    );
}

export function runDefSupportsSavedHD(
    runDef: RunDef,
    canSaveDisks: boolean
): boolean {
    return (
        runDef.includeSavedHD &&
        machineSupportsSavedHD(runDef.machine) &&
        canSaveDisks
    );
}

export function runDefSupportedScreenSizes(
    runDef: RunDef
): MachineScreenSize[] | undefined {
    return machineSupportedScreenSizes(runDef.machine, runDef.disks[0]?.family);
}

export function runDefSupportsResEdit(runDef: RunDef): boolean {
    if (!emulatorSupportsResEdit(runDef.machine.emulatorType)) {
        return false;
    }

    if (
        ["aux", "macosx", "next", "beos"].includes(
            runDef.disks[0]?.family ?? "classic"
        )
    ) {
        return false;
    }

    return true;
}

export function runDefDisks(
    runDef: RunDef,
    canSaveDisks: boolean = true
): EmulatorDiskDef[] {
    const {disks, machine, bootFromROM} = runDef;
    const emulatorDisks: EmulatorDiskDef[] = [...disks];
    if (runDef.includeInfiniteHD && runDefSupportsInfiniteHD(runDef)) {
        let infiniteHd;
        if (machine.platform === "NeXT") {
            infiniteHd = INFINITE_HD_NEXT;
        } else if (
            disks[0]?.infiniteHdVariant === "system6" ||
            (disks.length === 0 && machine.emulatorType === "Mini vMac") ||
            bootFromROM === true // The Classic boot ROM includes System 6.0.3
        ) {
            infiniteHd = INFINITE_HD6;
        } else if (disks[0]?.family === "macosx") {
            infiniteHd = INFINITE_HDX;
        } else if (disks[0]?.family === "beos") {
            infiniteHd = INFINITE_HD_BEOS;
        } else {
            infiniteHd = INFINITE_HD;
        }
        if (infiniteHd) {
            emulatorDisks.push(infiniteHd);
        }
    }
    if (runDefSupportsSavedHD(runDef, canSaveDisks)) {
        emulatorDisks.push(SAVED_HD);
    }
    if (runDefNeedsTheOutsideWorldDisk(runDef)) {
        emulatorDisks.push(THE_OUTSIDE_WORLD);
    }
    return emulatorDisks;
}

export function runDefFromUrl(urlString: string): RunDef | undefined {
    let url;
    try {
        url = new URL(urlString);
    } catch (e) {
        return undefined;
    }

    const {searchParams, pathname} = url;

    let isCustom = searchParams.has("edit");
    const isEmbed = pathname === "/embed";
    const screenUpdateMessages =
        isEmbed && searchParams.get("screen_update_messages") === "true";
    const screenUpdateInterval = screenUpdateMessages
        ? normalizeScreenUpdateInterval(
              Number(searchParams.get("screen_update_interval"))
          )
        : undefined;
    const startPaused = searchParams.get("paused") === "true";
    const autoPause = searchParams.get("auto_pause") === "true";
    let includeInfiniteHD;
    let includeSavedHD;
    const includeLibrary = searchParams.get("library") !== "false";
    const libraryDownloadURLs = [...searchParams.getAll("library_url")];
    const disks: SystemDiskDef[] = [];
    const yearDiskDef = diskFromYearPath(url.pathname);
    if (yearDiskDef) {
        disks.push(yearDiskDef);
        includeInfiniteHD = searchParams.get("infinite_hd") !== "false";
        includeSavedHD = searchParams.get("saved_hd") !== "false";
    } else {
        includeInfiniteHD = searchParams.get("infinite_hd") === "true";
        includeSavedHD = searchParams.get("saved_hd") === "true";
        isCustom = true;
    }

    for (const diskName of searchParams.getAll("disk")) {
        const disk =
            Object.values(SYSTEM_DISKS_BY_NAME).find(
                disk => systemDiskName(disk) === diskName
            ) ??
            ALL_DISKS.find(disk => disk.displayName === diskName) ??
            FLOPPY_DISKS.find(disk => disk.displayName === diskName);
        if (disk && !isPlaceholderDiskDef(disk)) {
            disks.push(disk);
        }
    }

    let machine: MachineDef | undefined = undefined;
    const machineName = searchParams.get("machine");
    if (machineName) {
        machine = MACHINES_BY_NAME[machineName];
        isCustom = true;
    }
    if (!machine && disks.length > 0) {
        machine = disks[0].preferredMachine;
    }
    if (!machine) {
        return undefined;
    }
    if (!yearDiskDef && pathname !== "/embed" && pathname !== "/run") {
        console.warn(
            "Run definition on an unexpected path; prefer /run",
            url.href
        );
    }
    let ramSize: MachineDefRAMSize | undefined = undefined;
    const ramSizeParam = searchParams.get("ram") as MachineDefRAMSize | null;
    if (ramSizeParam && machine.ramSizes.includes(ramSizeParam)) {
        ramSize = ramSizeParam;
        isCustom = true;
    } else if (disks[0]?.preferredRAMSize) {
        ramSize = disks[0].preferredRAMSize;
    }
    let screenSize: ScreenSize = isEmbed ? "embed" : "auto";
    const screenSizeParam = searchParams.get("screenSize");
    switch (screenSizeParam) {
        case "auto":
        case "fullscreen":
        case "window":
            screenSize = screenSizeParam;
            break;
        case null:
            break;
        default: {
            const [width, height] = screenSizeParam
                .split("x")
                .map(s => parseInt(s));
            if (!isNaN(width) && !isNaN(height)) {
                screenSize = {width, height};
            }
            break;
        }
    }
    let screenScale: number | undefined = undefined;
    const screenScaleParam =
        searchParams.get("screen_scale") ?? searchParams.get("screenScale");
    if (screenScaleParam) {
        const scale = parseFloat(screenScaleParam);
        if (!isNaN(scale)) {
            screenScale = scale;
        }
    }

    const cdromURLs = [
        ...searchParams.getAll("cdrom"),
        ...searchParams.getAll("cdrom_url"),
    ];
    const cdromPrefetchChunks: number[][] = [];
    for (const cdromPrefetch of searchParams.getAll("cdrom_prefetch")) {
        const chunks = cdromPrefetch
            .split(",")
            .map(s => parseInt(s))
            .filter(n => !isNaN(n));
        if (chunks.length > 0) {
            cdromPrefetchChunks.push(chunks);
        }
    }

    const diskURLs = searchParams.getAll("disk_url");
    const diskPrefetchChunks: number[][] = [];
    for (const diskPrefetch of searchParams.getAll("disk_prefetch")) {
        const chunks = diskPrefetch
            .split(",")
            .map(s => parseInt(s))
            .filter(n => !isNaN(n));
        if (chunks.length > 0) {
            diskPrefetchChunks.push(chunks);
        }
    }

    let ethernetProvider: EthernetProviderDef | undefined;
    const appleTalkZoneName = searchParams.get("appleTalk");
    if (appleTalkZoneName) {
        ethernetProvider = {type: "cloudflare", zoneName: appleTalkZoneName};
    } else if (searchParams.get("broadcast_channel_ethernet") === "true") {
        ethernetProvider = {type: "broadcast-channel"};
    }

    let customDate;
    const customDateParam = searchParams.get("date");
    if (customDateParam) {
        customDate = fromDateString(customDateParam);
    }
    const debugFallback = searchParams.get("debug_fallback") === "true";
    const debugAudio = searchParams.get("debug_audio") === "true";
    const debugPaused = searchParams.get("debug_paused") === "true";
    const debugLog = searchParams.get("debug_log") === "true";
    const debugTrackpad = searchParams.get("debug_trackpad") === "true";
    const blueSCSI = searchParams.get("blue_scsi") === "true";
    const bootFromROM = searchParams.get("boot_from_rom") === "true";
    const emulatorSettingsParam = searchParams.get("settings");
    let settings: EmulatorSettings | undefined = isEmbed
        ? DEFAULT_EMULATOR_SETTINGS
        : undefined;
    if (emulatorSettingsParam) {
        try {
            settings = {
                ...DEFAULT_EMULATOR_SETTINGS,
                ...JSON.parse(emulatorSettingsParam),
            };
        } catch (e) {
            console.error("Invalid emulator settings JSON, ignoring:", e);
        }
    }

    return {
        disks,
        includeInfiniteHD,
        includeSavedHD,
        includeLibrary,
        libraryDownloadURLs,
        machine,
        ramSize,
        bootFromROM,
        screenSize,
        screenScale,
        ethernetProvider,
        cdromURLs,
        cdromPrefetchChunks,
        diskURLs,
        diskPrefetchChunks,
        diskFiles: [],
        debugFallback,
        debugPaused,
        flags: {
            resEdit: searchParams.get("resedit") === "true" || undefined,
            customDate,
            debugAudio,
            debugLog,
            debugTrackpad,
            startPaused,
            autoPause,
            blueSCSI: emulatorHasOptionalBlueSCSI(machine.emulatorType)
                ? blueSCSI
                : undefined,
        },
        isCustom,
        isEmbed,
        screenUpdateMessages,
        screenUpdateInterval,
        settings,
    };
}

export function runDefToUrl(runDef: RunDef, toEmbed: boolean = false): string {
    const {disks, machine, ethernetProvider} = runDef;
    let url: URL;
    if (disks.length === 1 && ALL_DISKS.includes(disks[0]) && !toEmbed) {
        url = new URL(diskToYearPath(disks[0]), location.href);
        if (!runDef.includeInfiniteHD) {
            url.searchParams.set("infinite_hd", "false");
        }
        if (!runDef.includeSavedHD) {
            url.searchParams.set("saved_hd", "false");
        }
    } else {
        url = new URL(toEmbed ? "/embed" : "/run", location.href);
        for (const disk of disks) {
            url.searchParams.append("disk", systemDiskName(disk));
        }
        if (runDef.includeInfiniteHD) {
            url.searchParams.set("infinite_hd", "true");
        }
        if (runDef.includeSavedHD) {
            url.searchParams.set("saved_hd", "true");
        }
    }
    if (!runDef.includeLibrary && !toEmbed) {
        url.searchParams.set("library", "false");
    }
    for (const libraryURL of runDef.libraryDownloadURLs) {
        url.searchParams.append("library_url", libraryURL);
    }
    for (const cdromURL of runDef.cdromURLs) {
        url.searchParams.append("cdrom", cdromURL);
    }
    for (const cdromPrefetch of runDef.cdromPrefetchChunks) {
        url.searchParams.append("cdrom_prefetch", cdromPrefetch.join(","));
    }
    for (const diskURL of runDef.diskURLs ?? []) {
        url.searchParams.append("disk_url", diskURL);
    }
    for (const diskPrefetch of runDef.diskPrefetchChunks ?? []) {
        url.searchParams.append("disk_prefetch", diskPrefetch.join(","));
    }

    if (
        toEmbed ||
        disks.length !== 1 ||
        machine !== disks[0].preferredMachine
    ) {
        url.searchParams.set("machine", machine.name);
    }
    if (runDef.bootFromROM) {
        url.searchParams.set("boot_from_rom", "true");
    }
    if (
        runDef.ramSize &&
        runDef.ramSize !== machine.ramSizes[0] &&
        runDef.ramSize !== disks[0]?.preferredRAMSize
    ) {
        url.searchParams.set("ram", runDef.ramSize);
    }
    if (runDef.screenSize !== "auto") {
        url.searchParams.set(
            "screenSize",
            typeof runDef.screenSize === "object"
                ? `${runDef.screenSize.width}x${runDef.screenSize.height}`
                : runDef.screenSize
        );
    }
    if (runDef.screenScale !== undefined) {
        url.searchParams.set("screen_scale", runDef.screenScale.toString());
    }
    switch (ethernetProvider?.type) {
        case "cloudflare":
            url.searchParams.set("appleTalk", ethernetProvider.zoneName);
            break;
        case "broadcast-channel":
            url.searchParams.set("broadcast_channel_ethernet", "true");
            break;
    }
    if (runDef.flags.customDate) {
        url.searchParams.set("date", toDateString(runDef.flags.customDate));
    }

    if (runDef.flags.debugAudio) {
        url.searchParams.set("debug_audio", "true");
    }
    if (runDef.flags.debugLog) {
        url.searchParams.set("debug_log", "true");
    }
    if (runDef.flags.resEdit) {
        url.searchParams.set("resedit", "true");
    }
    if (runDef.debugPaused) {
        url.searchParams.set("debug_paused", "true");
    }
    if (runDef.debugFallback) {
        url.searchParams.set("debug_fallback", "true");
    }
    if (runDef.flags.debugTrackpad) {
        url.searchParams.set("debug_trackpad", "true");
    }
    if (runDef.flags.startPaused) {
        url.searchParams.set("paused", "true");
    }
    if (runDef.flags.autoPause) {
        url.searchParams.set("auto_pause", "true");
    }
    if (runDef.screenUpdateMessages) {
        url.searchParams.set("screen_update_messages", "true");
        const interval = normalizeScreenUpdateInterval(
            runDef.screenUpdateInterval ?? 0
        );
        if (interval)
            url.searchParams.set("screen_update_interval", String(interval));
    }
    if (
        emulatorHasOptionalBlueSCSI(runDef.machine.emulatorType) &&
        runDef.flags.blueSCSI
    ) {
        url.searchParams.set("blue_scsi", "true");
    }
    if (runDef.settings) {
        url.searchParams.set("settings", JSON.stringify(runDef.settings));
    }
    return url.toString();
}

function diskToYearPath(disk: SystemDiskDef): string {
    for (const [year, disks] of Object.entries(DISKS_BY_YEAR)) {
        if (!disks.includes(disk)) {
            continue;
        }
        // Disambiguate variants of the same disk, but otherwise keep URLs short.
        const diskTitle =
            disks.filter(d => d.displayName === disk.displayName).length > 1
                ? systemDiskName(disk)
                : disk.displayName;
        return `/${year}/${encodeURIComponent(diskTitle)}`;
    }
    throw new Error(`Disk not found in any year: ${disk.displayName}`);
}

function diskFromYearPath(pathname: string): SystemDiskDef | undefined {
    const pieces = pathname.split("/");
    if (pieces.length !== 3) {
        return undefined;
    }
    const year = parseInt(pieces[1]);
    if (isNaN(year)) {
        return undefined;
    }
    const disks = DISKS_BY_YEAR[year];
    if (!disks) {
        return undefined;
    }
    const diskName = decodeURIComponent(pieces[2]);
    const disk = disks.find(
        disk =>
            disk.displayName === diskName ||
            (isSystemDiskDef(disk) && systemDiskName(disk) === diskName)
    );
    if (!disk || isPlaceholderDiskDef(disk)) {
        return undefined;
    }
    return disk;
}

export const MAX_SCREEN_UPDATE_INTERVAL = 10_000;

export function normalizeScreenUpdateInterval(
    interval: number
): number | undefined {
    return Number.isFinite(interval) && interval > 0
        ? Math.max(
              1,
              Math.min(MAX_SCREEN_UPDATE_INTERVAL, Math.floor(interval))
          )
        : undefined;
}
