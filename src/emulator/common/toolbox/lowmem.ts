// Classic Mac OS low-memory globals, using the names from Apple's LowMem.h.
export const LowMem = {
    SysVersion: 0x015a,
    Lo3Bytes: 0x031a,
    FCBSPtr: 0x034e,
    FSFCBLen: 0x03f6,
    CurApName: 0x0910,
    TopMapHndl: 0x0a50,
    SysMapHndl: 0x0a54,
    MMU32Bit: 0x0cb2,
} as const;
