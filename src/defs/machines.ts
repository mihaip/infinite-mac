import mac128KRomPath from "@/Data/Mac-128K.rom";
import mac512KRomPath from "@/Data/Mac-512K.rom";
import macPlusRomPath from "@/Data/Mac-Plus.rom";
import macSERomPath from "@/Data/Mac-SE.rom";
import macSEFDHDRomPath from "@/Data/Mac-SE-FDHD.rom";
import macClassicRomPath from "@/Data/Mac-Classic.rom";
import macIIRomPath from "@/Data/Mac-II.rom";
import macIIxRomPath from "@/Data/Mac-IIx.rom";
import macIIfxRomPath from "@/Data/Mac-IIfx.rom";
import macPortableRomPath from "@/Data/Mac-Portable.rom";
import lcRomPath from "@/Data/LC.rom";
import lcIIRomPath from "@/Data/LC-II.rom";
import lcIIIRomPath from "@/Data/LC-III.rom";
import macLC475RomPath from "@/Data/LC-475.rom";
import macLC475PramPath from "@/Data/LC-475-pram.bin?url";
import quadra650RomPath from "@/Data/Quadra-650.rom";
import quadra700PramPath from "@/Data/Quadra-700-pram.bin?url";
import quadra700RomPath from "@/Data/Quadra-700.rom";
import newWorldRomPath from "@/Data/New-World.rom";
import powerMacintosh6100RomPath from "@/Data/Power-Macintosh-6100.rom";
import powerMacintosh7300RomPath from "@/Data/Power-Macintosh-7300.rom";
import powerMacintosh7300NvramPath from "@/Data/Power-Macintosh-7300-nvram.bin?url";
import powerMacintosh7300PramPath from "@/Data/Power-Macintosh-7300-pram.bin?url";
import powerMacintosh7500RomPath from "@/Data/Power-Macintosh-7500.rom";
import powerMacintosh9500RomPath from "@/Data/Power-Macintosh-9500.rom";
import powerMacintoshG3RomPath from "@/Data/Power-Macintosh-G3.rom";
import atiMach64RomPath from "@/Data/ATI-Mach64.rom";
import powerMacintoshG3BWBootRomPath from "@/Data/Power-Macintosh-G3-BW-Boot.rom";
import iMacG3233BootRomPath from "@/Data/iMac-G3-233-Boot.rom";
import iMacG3233NvramPath from "@/Data/iMac-G3-233-nvram.bin?url";
import iMacG3233PramPath from "@/Data/iMac-G3-233-pram.bin?url";
import nextRev10V41RomPath from "@/Data/NeXT-Rev_1.0_v41.rom";
import nextRev25V66RomPath from "@/Data/NeXT-Rev_2.5_v66.rom";
import nextRev33V74RomPath from "@/Data/NeXT-Rev_3.3_v74.rom";
import basiliskPrefsPath from "@/Data/BasiliskIIPrefs.txt";
import sheepShaverPrefsPath from "@/Data/SheepShaverPrefs.txt";
import emptyPrefsPath from "@/Data/EmptyPrefs.txt";
import pearPCConfigPath from "@/Data/PearPCConfig.txt";
import pearpcVideoXPath from "@/Data/PearPC-video-x.rom";
import previousConfigPath from "@/Data/PreviousConfig.txt";
import deviceImageHeaderPath from "@/Data/Device Image Header (All Drivers).hda";
import macIIDisplayCardRomPath from "@/Data/mac-ii-display-card.rom";
import macIIDisplayCard824RomPath from "@/Data/mac-ii-display-card-8-24.rom";
import se30VideoRomPath from "@/Data/se30-video.rom";
import {type EmulatorDef, type EmulatorCpu} from "@/emulator/common/emulators";
import {type SystemFamily} from "@/defs/disks";

export type MachineDef = EmulatorDef & {
    name: string;
    cpu: EmulatorCpu;
    speedGovernorTargetIPS?: number; // If specified, use the speed governor to try to hit this target IPS.
    // Use instruction-based timers instead of the host clock in DingusPPC.
    disableRealtime?: boolean;
    romPath: string;
    gestaltID: number;
    modifier?: "FDHD";
    prefsPath: string;
    fixedScreenSize?: MachineScreenSize;
    videoDevice?: VideoDevice;
    // Family-specific sizes override the default list.
    supportedScreenSizes?: {default: MachineScreenSize[]} & Partial<
        Record<SystemFamily, MachineScreenSize[]>
    >;
    mfsOnly?: boolean;
    bezelStyle: "Beige" | "Platinum" | "Pinstripes" | "NeXT";
    ramSizes: MachineDefRAMSize[]; // First value is the default
    platform?: MachinePlatform;
    // Optional map from file name to URL with extra files to include in the
    // Emscripten filesystem when starting this machine.
    extraFiles?: {[fileName: string]: string};
    // If requesting debug logs, OpenFirmware variables to set to also enable a
    // verbose boot.
    verboseBootEnvVars?: {[name: string]: string};
    hasSCSI?: boolean;
    canBootFromROM?: boolean;
    // If true, the ROM ends up with a more system heap and needs an older and
    // smaller SCSI driver in the injeected device image header.
    requiresCompactSCSIDriver?: boolean;
    isHidden?: boolean;
};

export type MachineScreenSize = {
    width: number;
    height: number;
    monitorId?: string; // Generatea a sense code for DingusPPC and Snow
};

export type MachineDefRAMSize = `${number}M` | `${number}K`;

export type MachinePlatform = "Macintosh" | "NeXT";

export type VideoDevice = "Toby" | "MDC12" | "V8" | "DAFB";

const snowSupportedScreenSizes = {
    default: [
        {width: 1152, height: 870, monitorId: "RGB21"},
        {width: 832, height: 624, monitorId: "RGB16"},
        {width: 640, height: 870, monitorId: "PortraitBW"},
        {width: 640, height: 480, monitorId: "HiRes14"},
        {width: 512, height: 384, monitorId: "RGB12"},
    ],
};

export const MAC_128K: MachineDef = {
    name: "Mac 128K",
    cpu: "68000",
    romPath: mac128KRomPath,
    gestaltID: 1,
    emulatorType: "Mini vMac",
    emulatorSubtype: "128K",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    mfsOnly: true,
    ramSizes: ["128K"],
};

export const MAC_128K_SNOW: MachineDef = {
    name: "Mac 128K (Snow)",
    cpu: "68000",
    romPath: mac128KRomPath,
    gestaltID: 1,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    mfsOnly: true,
    ramSizes: ["128K"],
};

export const MAC_512K_SNOW: MachineDef = {
    name: "Mac 512K (Snow)",
    cpu: "68000",
    romPath: mac512KRomPath,
    // Uses gestalt ID 2 (normally Macintosh XL) to disambiguate the 512K within
    // the Snow frontend.
    gestaltID: 2,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    ramSizes: ["512K"],
};

export const MAC_512KE: MachineDef = {
    name: "Mac 512Ke",
    cpu: "68000",
    romPath: macPlusRomPath,
    gestaltID: 3,
    emulatorType: "Mini vMac",
    emulatorSubtype: "512Ke",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    ramSizes: ["512K"],
};

export const MAC_512KE_SNOW: MachineDef = {
    name: "Mac 512Ke (Snow)",
    cpu: "68000",
    romPath: macPlusRomPath,
    gestaltID: 3,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    ramSizes: ["512K", "128K"],
};

export const MAC_PLUS: MachineDef = {
    name: "Mac Plus",
    cpu: "68000",
    romPath: macPlusRomPath,
    gestaltID: 4,
    emulatorType: "Mini vMac",
    emulatorSubtype: "Plus",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    ramSizes: ["4M"],
};

export const MAC_PLUS_SNOW: MachineDef = {
    name: "Mac Plus (Snow)",
    cpu: "68000",
    romPath: macPlusRomPath,
    gestaltID: 4,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Beige",
    hasSCSI: true,
    requiresCompactSCSIDriver: true,
    ramSizes: ["4M", "2M", "1M"],
};

export const MAC_SE: MachineDef = {
    name: "Mac SE",
    cpu: "68000",
    romPath: macSERomPath,
    gestaltID: 5,
    emulatorType: "Mini vMac",
    emulatorSubtype: "SE",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Platinum",
    ramSizes: ["4M"],
};

export const MAC_SE_SNOW: MachineDef = {
    name: "Mac SE (Snow)",
    cpu: "68000",
    romPath: macSERomPath,
    gestaltID: 5,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Platinum",
    hasSCSI: true,
    requiresCompactSCSIDriver: true,
    ramSizes: ["4M", "2M", "1M"],
};

export const MAC_SE_FDHD_SNOW: MachineDef = {
    name: "Mac SE FDHD (Snow)",
    cpu: "68000",
    romPath: macSEFDHDRomPath,
    gestaltID: 5,
    modifier: "FDHD",
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["4M", "2M", "1M"],
};

export const MAC_CLASSIC_SNOW: MachineDef = {
    name: "Mac Classic (Snow)",
    canBootFromROM: true,
    cpu: "68000",
    romPath: macClassicRomPath,
    // SHA-256: c1c47260bacac2473e21849925fbfdf48e5ab584aaef7c6d54569d0cb6b41cce
    // See snow/core/src/mac/mod.rs (MacModel::ROMS) for valid ROM signatures.
    gestaltID: 17,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["4M", "2M", "1M"],
};

export const MAC_II: MachineDef = {
    name: "Mac II",
    cpu: "68020",
    romPath: macIIRomPath,
    gestaltID: 6,
    emulatorType: "Mini vMac",
    emulatorSubtype: "II",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 640, height: 480},
    bezelStyle: "Platinum",
    ramSizes: ["8M"],
};

export const MAC_II_SNOW: MachineDef = {
    name: "Mac II (Snow)",
    cpu: "68020",
    romPath: macIIRomPath,
    gestaltID: 6,
    emulatorType: "Snow",
    videoDevice: "Toby",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "4M", "2M", "1M"],
    extraFiles: {
        "mac-ii-display-card.rom": macIIDisplayCardRomPath,
    },
};

export const MAC_II_FDHD_SNOW: MachineDef = {
    name: "Mac II FDHD (Snow)",
    cpu: "68020",
    romPath: macIIxRomPath,
    gestaltID: 6,
    modifier: "FDHD",
    emulatorType: "Snow",
    videoDevice: "Toby",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "128M", "32M", "16M", "4M", "2M", "1M"],
    extraFiles: {
        "mac-ii-display-card.rom": macIIDisplayCardRomPath,
    },
};

export const MAC_IIx: MachineDef = {
    name: "Mac IIx",
    cpu: "68030",
    romPath: macIIxRomPath,
    gestaltID: 7,
    emulatorType: "Mini vMac",
    emulatorSubtype: "IIx",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 640, height: 480},
    bezelStyle: "Platinum",
    ramSizes: ["32M"],
};

export const MAC_IIx_SNOW: MachineDef = {
    name: "Mac IIx (Snow)",
    cpu: "68030",
    romPath: macIIxRomPath,
    gestaltID: 7,
    emulatorType: "Snow",
    videoDevice: "MDC12",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "128M", "32M", "16M", "4M", "2M", "1M"],
    extraFiles: {
        "mac-ii-display-card-8-24.rom": macIIDisplayCard824RomPath,
    },
};

export const MAC_IIcx_SNOW: MachineDef = {
    name: "Mac IIcx (Snow)",
    cpu: "68030",
    romPath: macIIxRomPath,
    gestaltID: 8,
    emulatorType: "Snow",
    videoDevice: "MDC12",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "128M", "32M", "16M", "4M", "2M", "1M"],
    extraFiles: {
        "mac-ii-display-card-8-24.rom": macIIDisplayCard824RomPath,
    },
};

export const MAC_SE30_SNOW: MachineDef = {
    name: "Mac SE/30 (Snow)",
    cpu: "68030",
    romPath: macIIxRomPath,
    gestaltID: 9,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 512, height: 342},
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "128M", "32M", "16M", "4M", "2M", "1M"],
    extraFiles: {
        "se30-video.rom": se30VideoRomPath,
    },
};

export const MAC_PORTABLE_SNOW: MachineDef = {
    name: "Mac Portable (Snow)",
    cpu: "68000",
    romPath: macPortableRomPath,
    gestaltID: 10,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    fixedScreenSize: {width: 640, height: 400},
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "1M", "2M", "3M", "4M", "5M", "9M"],
};

export const MAC_IIFX: MachineDef = {
    name: "Mac IIfx",
    cpu: "68030",
    romPath: macIIfxRomPath,
    // Empirically determined to get realistic results in MacBench 4.0 and
    // Speedometer 4.0.2.
    speedGovernorTargetIPS: 4_000_000,
    gestaltID: 13,
    emulatorType: "BasiliskII",
    prefsPath: basiliskPrefsPath,
    bezelStyle: "Platinum",
    ramSizes: ["128M", "64M", "32M", "16M", "8M", "4M"],
};

export const LC_SNOW: MachineDef = {
    name: "LC (Snow)",
    cpu: "68020",
    romPath: lcRomPath,
    gestaltID: 19,
    emulatorType: "Snow",
    videoDevice: "V8",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: {
        default: [
            {width: 640, height: 480, monitorId: "HiRes14"},
            {width: 512, height: 384, monitorId: "RGB12"},
        ],
    },
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["10M", "6M", "4M", "2M"],
};

export const LC_II_SNOW: MachineDef = {
    name: "LC II (Snow)",
    cpu: "68030",
    romPath: lcIIRomPath,
    gestaltID: 37,
    emulatorType: "Snow",
    videoDevice: "V8",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: {
        default: [
            {width: 640, height: 480, monitorId: "HiRes14"},
            {width: 512, height: 384, monitorId: "RGB12"},
        ],
    },
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["10M", "8M", "6M", "4M"],
};

export const LC_III_SNOW: MachineDef = {
    name: "LC III (Snow)",
    cpu: "68030",
    romPath: lcIIIRomPath,
    gestaltID: 27,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: {
        default: [
            {width: 832, height: 624, monitorId: "RGB16"},
            {width: 640, height: 870, monitorId: "PortraitBW"},
            {width: 640, height: 480, monitorId: "HiRes14"},
            {width: 512, height: 384, monitorId: "RGB12"},
        ],
    },
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["36M", "20M", "12M", "8M", "6M", "5M", "4M"],
    extraFiles: {
        // The LC 475 PRAM works here too (to enable color and 32-bit addressing)
        "pram.bin": macLC475PramPath,
    },
};

export const LC_475_SNOW: MachineDef = {
    name: "LC 475 (Snow)",
    cpu: "68040",
    romPath: macLC475RomPath,
    gestaltID: 89,
    emulatorType: "Snow",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["36M", "20M", "12M", "8M", "6M", "4M"],
    extraFiles: {
        "pram.bin": macLC475PramPath,
    },
};

export const QUADRA_700_SNOW: MachineDef = {
    name: "Quadra 700 (Snow)",
    cpu: "68040",
    romPath: quadra700RomPath,
    gestaltID: 22,
    emulatorType: "Snow",
    videoDevice: "DAFB",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["8M", "64M", "32M", "16M", "4M"],
    extraFiles: {
        "pram.bin": quadra700PramPath,
    },
};

export const QUADRA_800_SNOW: MachineDef = {
    name: "Quadra 800 (Snow)",
    cpu: "68040",
    romPath: quadra650RomPath,
    gestaltID: 35,
    emulatorType: "Snow",
    videoDevice: "DAFB",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: snowSupportedScreenSizes,
    bezelStyle: "Platinum",
    hasSCSI: true,
    ramSizes: ["40M", "72M", "136M", "8M", "16M", "24M"],
    extraFiles: {
        // The Quadra 700 PRAM works here too (to enable color and 32-bit
        // addressing)
        "pram.bin": quadra700PramPath,
    },
};

export const QUADRA_650: MachineDef = {
    name: "Quadra 650",
    cpu: "68040",
    romPath: quadra650RomPath,
    // Empirically determined to get realistic results in MacBench 4.0 and
    // Speedometer 4.0.2.
    speedGovernorTargetIPS: 8_000_000,
    gestaltID: 36,
    emulatorType: "BasiliskII",
    prefsPath: basiliskPrefsPath,
    bezelStyle: "Platinum",
    ramSizes: ["128M", "64M", "32M", "16M", "8M", "4M"],
};

export const POWER_MACINTOSH_6100: MachineDef = {
    name: "Power Macintosh 6100",
    cpu: "601",
    romPath: powerMacintosh6100RomPath,
    gestaltID: 67,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    supportedScreenSizes: {
        default: [
            {width: 832, height: 624, monitorId: "Multiscan17in"},
            {width: 640, height: 870, monitorId: "MacRGB15in"},
            {width: 640, height: 480, monitorId: "Multiscan15in"},
        ],
    },
    bezelStyle: "Platinum",
    // The 6100 has 8MB of RAM soldered to the motherboard, these are sizes with
    // with pairs of 64, 32, 16, 8, 4, and 2MB and 0MB SIMMs installed.
    ramSizes: ["136M", "72M", "40M", "24M", "12M", "8M"],
};

export const POWER_MACINTOSH_9500: MachineDef = {
    name: "Power Macintosh 9500",
    cpu: "604",
    romPath: powerMacintosh9500RomPath,
    gestaltID: 67,
    emulatorType: "SheepShaver",
    prefsPath: sheepShaverPrefsPath,
    bezelStyle: "Platinum",
    ramSizes: ["256M", "128M", "64M", "32M", "16M"],
};

export const POWER_MACINTOSH_7200: MachineDef = {
    name: "Power Macintosh 7200",
    cpu: "601",
    romPath: powerMacintosh7500RomPath,
    gestaltID: 108,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    bezelStyle: "Platinum",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "Multiscan20in"},
            {width: 1024, height: 768, monitorId: "MacRGB19in"},
            {width: 832, height: 624, monitorId: "Multiscan17in"},
            {width: 640, height: 870, monitorId: "MacRGB15in"},
            {width: 640, height: 480, monitorId: "Multiscan15in"},
        ],
    },
    ramSizes: ["16M", "32M", "64M", "128M", "256M"],
};

export const POWER_MACINTOSH_7300: MachineDef = {
    name: "Power Macintosh 7300",
    cpu: "604",
    romPath: powerMacintosh7300RomPath,
    gestaltID: 109,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    bezelStyle: "Platinum",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "Multiscan20in"},
            {width: 1024, height: 768, monitorId: "MacRGB19in"},
            {width: 832, height: 624, monitorId: "Multiscan17in"},
            {width: 640, height: 870, monitorId: "MacRGB15in"},
            {width: 640, height: 480, monitorId: "Multiscan15in"},
        ],
        beos: [
            // Should match BEOS_SCREEN_MODES
            // Choose monitor IDs with the closest Mac OS startup resolution.
            {width: 1600, height: 1200, monitorId: "Multiscan20in"},
            {width: 1280, height: 1024, monitorId: "Multiscan20in"},
            {width: 1024, height: 768, monitorId: "MacRGB19in"},
            {width: 800, height: 600, monitorId: "Multiscan17in"},
            {width: 640, height: 480, monitorId: "HiRes12-14in"},
        ],
    },
    extraFiles: {
        "nvram.bin": powerMacintosh7300NvramPath,
        "pram.bin": powerMacintosh7300PramPath,
    },
    ramSizes: ["16M", "32M", "64M", "128M", "256M"],
};

export const POWER_MACINTOSH_7500: MachineDef = {
    name: "Power Macintosh 7500",
    cpu: "601",
    romPath: powerMacintosh7500RomPath,
    gestaltID: 68,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    bezelStyle: "Platinum",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "Multiscan20in"},
            {width: 1024, height: 768, monitorId: "MacRGB19in"},
            {width: 832, height: 624, monitorId: "Multiscan17in"},
            {width: 640, height: 870, monitorId: "MacRGB15in"},
            {width: 640, height: 480, monitorId: "Multiscan15in"},
        ],
    },
    ramSizes: ["16M", "32M", "64M", "128M", "256M"],
};

export const POWER_MACINTOSH_G3_BEIGE: MachineDef = {
    name: "Power Macintosh G3 (Beige)",
    cpu: "G3",
    romPath: powerMacintoshG3RomPath,
    gestaltID: 510,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    bezelStyle: "Platinum",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "MacColor21in"},
            {width: 1024, height: 768, monitorId: "Multiscan17in"},
            {width: 832, height: 624, monitorId: "Multiscan15in"},
            {width: 640, height: 480, monitorId: "HiRes12-14in"},
        ],
    },
    ramSizes: ["256M", "128M", "64M", "32M"],
    extraFiles: {
        "apm_all_drivers.bin": deviceImageHeaderPath,
    },
    verboseBootEnvVars: {
        "boot-command": "0 bootr -v",
    },
};

export const POWER_MACINTOSH_G3_BW_DPPC: MachineDef = {
    name: "Power Macintosh G3 (Blue & White) - Experimental",
    cpu: "G3",
    romPath: powerMacintoshG3BWBootRomPath,
    gestaltID: 406,
    emulatorType: "DingusPPC",
    prefsPath: emptyPrefsPath,
    bezelStyle: "Pinstripes",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "MacColor21in"},
            {width: 1024, height: 768, monitorId: "Multiscan17in"},
            {width: 832, height: 624, monitorId: "Multiscan15in"},
            {width: 640, height: 480, monitorId: "HiRes12-14in"},
        ],
    },
    ramSizes: ["256M", "128M", "64M", "32M"],
    extraFiles: {
        "113-32900-004_Apple_MACH64.bin": atiMach64RomPath,
        "apm_all_drivers.bin": deviceImageHeaderPath,
    },
    verboseBootEnvVars: {
        "boot-args": "-v",
    },
    isHidden: true, // Not materially interesting (vs the other DingusPPC machines)
};

export const IMAC_G3: MachineDef = {
    name: "iMac G3 (233 Mhz)",
    cpu: "G3",
    romPath: iMacG3233BootRomPath,
    gestaltID: 406,
    emulatorType: "DingusPPC",
    // The iMac ROM can miss short hardware signals and hang in a polling loop
    // when guest timers advance with the host clock.
    disableRealtime: true,
    prefsPath: emptyPrefsPath,
    bezelStyle: "Pinstripes",
    supportedScreenSizes: {
        default: [
            {width: 1152, height: 870, monitorId: "MacColor21in"},
            {width: 1024, height: 768, monitorId: "Multiscan17in"},
            {width: 832, height: 624, monitorId: "Multiscan15in"},
            {width: 640, height: 480, monitorId: "HiRes12-14in"},
        ],
    },
    ramSizes: ["128M", "64M", "32M", "256M", "512M", "1024M"],
    extraFiles: {
        "113-32900-004_Apple_MACH64.bin": atiMach64RomPath,
        "apm_all_drivers.bin": deviceImageHeaderPath,
        "nvram.bin": iMacG3233NvramPath,
        "pram.bin": iMacG3233PramPath,
    },
    verboseBootEnvVars: {
        "boot-args": "-v",
    },
};

export const POWER_MACINTOSH_G3_BW: MachineDef = {
    name: "Power Macintosh G3 (Blue & White)",
    cpu: "G3",
    romPath: newWorldRomPath,
    gestaltID: 406,
    emulatorType: "SheepShaver",
    prefsPath: sheepShaverPrefsPath,
    bezelStyle: "Pinstripes",
    ramSizes: ["256M", "128M", "64M"],
};

export const POWER_MACINTOSH_G4_PEARPC: MachineDef = {
    name: "Power Macintosh G4 (PCI Graphics)",
    cpu: "G3",
    romPath: powerMacintoshG3BWBootRomPath,
    gestaltID: 406,
    emulatorType: "PearPC",
    prefsPath: pearPCConfigPath,
    bezelStyle: "Pinstripes",
    ramSizes: ["256M", "128M", "64M", "32M"],
    extraFiles: {
        "video.x": pearpcVideoXPath,
        "apm_all_drivers.bin": deviceImageHeaderPath,
    },
};

export const NEXT_COMPUTER: MachineDef = {
    name: "NeXT Computer",
    cpu: "68030",
    romPath: nextRev10V41RomPath,
    gestaltID: 0, // NEXT_CUBE030
    emulatorType: "Previous",
    emulatorSubtype: "NeXT Computer",
    prefsPath: previousConfigPath,
    fixedScreenSize: {width: 1120, height: 832},
    bezelStyle: "NeXT",
    ramSizes: ["64M", "32M", "16M"],
    platform: "NeXT",
};

export const NEXT_CUBE: MachineDef = {
    name: "NeXTcube",
    cpu: "68040",
    romPath: nextRev25V66RomPath,
    gestaltID: 1, // NEXT_CUBE040
    emulatorType: "Previous",
    emulatorSubtype: "NeXTcube",
    prefsPath: previousConfigPath,
    fixedScreenSize: {width: 1120, height: 832},
    bezelStyle: "NeXT",
    ramSizes: ["64M", "32M", "16M"],
    platform: "NeXT",
};

export const NEXT_STATION: MachineDef = {
    name: "NeXTstation",
    cpu: "68040",
    romPath: nextRev25V66RomPath,
    gestaltID: 2, // NEXT_STATION
    emulatorType: "Previous",
    emulatorSubtype: "NeXTstation",
    prefsPath: previousConfigPath,
    fixedScreenSize: {width: 1120, height: 832},
    bezelStyle: "NeXT",
    ramSizes: ["32M", "16M"],
    platform: "NeXT",
};

export const NEXT_STATION_TURBO_COLOR: MachineDef = {
    name: "NeXTstation Turbo Color",
    cpu: "68040",
    romPath: nextRev33V74RomPath,
    gestaltID: 2, // NEXT_STATION
    emulatorType: "Previous",
    emulatorSubtype: "NeXTstation Turbo Color",
    prefsPath: previousConfigPath,
    fixedScreenSize: {width: 1120, height: 832},
    bezelStyle: "NeXT",
    ramSizes: ["128M", "64M", "32M", "16M"],
    platform: "NeXT",
};

export const ALL_MACHINES = [
    MAC_128K,
    MAC_128K_SNOW,
    MAC_512K_SNOW,
    MAC_512KE,
    MAC_512KE_SNOW,
    MAC_PLUS,
    MAC_PLUS_SNOW,
    MAC_SE,
    MAC_SE_SNOW,
    MAC_SE_FDHD_SNOW,
    MAC_CLASSIC_SNOW,
    MAC_II,
    MAC_II_SNOW,
    MAC_II_FDHD_SNOW,
    MAC_IIx,
    MAC_IIx_SNOW,
    MAC_IIcx_SNOW,
    MAC_SE30_SNOW,
    MAC_PORTABLE_SNOW,
    MAC_IIFX,
    LC_SNOW,
    LC_II_SNOW,
    LC_III_SNOW,
    LC_475_SNOW,
    QUADRA_700_SNOW,
    QUADRA_650,
    QUADRA_800_SNOW,
    POWER_MACINTOSH_6100,
    POWER_MACINTOSH_7200,
    POWER_MACINTOSH_7300,
    POWER_MACINTOSH_7500,
    POWER_MACINTOSH_9500,
    POWER_MACINTOSH_G3_BEIGE,
    IMAC_G3,
    POWER_MACINTOSH_G3_BW_DPPC,
    POWER_MACINTOSH_G3_BW,
    POWER_MACINTOSH_G4_PEARPC,
    NEXT_COMPUTER,
    NEXT_CUBE,
    NEXT_STATION,
    NEXT_STATION_TURBO_COLOR,
];

export const MACHINES_BY_NAME = Object.fromEntries(
    ALL_MACHINES.map(machine => [machine.name, machine])
);

export const DEFAULT_SUPPORTED_SCREEN_SIZES = [
    {width: 1600, height: 1200},
    {width: 1280, height: 1024},
    {width: 1152, height: 870},
    {width: 1024, height: 768},
    {width: 800, height: 600},
    {width: 640, height: 480},
];

export function machineSupportedScreenSizes(
    machine: MachineDef,
    family?: SystemFamily
): MachineScreenSize[] | undefined {
    const sizes = machine.supportedScreenSizes;
    return sizes?.[family ?? "default"] ?? sizes?.default;
}

export function machineSupportsInfiniteHD(machine: MachineDef): boolean {
    if (machine.emulatorType === "Snow") {
        return machine.hasSCSI === true;
    }
    if (machine.emulatorType === "Mini vMac") {
        return !machine.mfsOnly;
    }
    return true;
}

export function machineSupportsSavedHD(machine: MachineDef): boolean {
    if (machine.emulatorType === "Snow") {
        return machine.hasSCSI === true;
    }
    return !machine.mfsOnly;
}

export function machineDisplayName(machine: MachineDef): string {
    return machine.emulatorType === "Snow"
        ? machine.name.replace(/ \(Snow\)$/, "")
        : machine.name;
}
