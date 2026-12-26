import {BinaryReader, bytes, i16, struct, u8, u16, u32} from "@/lib/binary";
import {OSType} from "@/emulator/common/toolbox/fourcc";
import {
    byteCount,
    hex,
    type FieldReader,
} from "@/emulator/common/toolbox/resources/fields";

export type DecodedSound = {
    sampleRate: number;
    channels: number;
    bitsPerSample: 8 | 16;
    littleEndian: boolean;
    samples: Uint8Array;
};

/** Source: Sound.h, SndListResource, ModRef, SndCommand and sampled-sound headers;
 * Inside Macintosh: Sound, Sound Manager, "The Sound Resource".
 */
export function readSoundFields(r: FieldReader): void {
    const format = r.read("Format", u16);
    if (format === 1) {
        const count = r.read("Modifier count", u16);
        for (let i = 1; i <= count; i++) {
            r.group(`Modifier ${i}`, () => {
                const synthesizer = r.read(
                    "Synthesizer",
                    u16,
                    formatSynthesizer
                );
                r.read("Initialization", u32, hex);
                return formatSynthesizer(synthesizer);
            });
        }
    } else if (format === 2) {
        r.read("Reference count", u16);
    } else {
        r.read("Data", bytes(r.remaining), byteCount);
        return;
    }
    const count = r.read("Command count", u16);
    const sampleOffsets = new Set<number>();
    for (let i = 1; i <= count; i++) {
        r.group(`Command ${i}`, () => {
            const command = r.read("Command", u16, hex);
            const definition = SOUND_COMMAND_DEFS[command & ~DATA_OFFSET_FLAG];
            const param1 = r.read("Parameter 1", i16);
            const isOffset = Boolean(command & DATA_OFFSET_FLAG);
            const param2 = r.read(
                isOffset ? "Resource offset" : "Parameter 2",
                u32,
                hex
            );
            if (isOffset && definition?.sampled) sampleOffsets.add(param2);
            const label = definition?.label ?? "Unknown command";
            const parameters = isOffset
                ? `offset ${hex(param2)}`
                : `${param1}, ${hex(param2)}`;
            return `${label} · ${parameters}`;
        });
    }
    const offsets = [...sampleOffsets].sort((a, b) => a - b);
    const end = r.position + r.remaining;
    for (const [index, offset] of offsets.entries()) {
        if (offset > r.position)
            r.read("Data", bytes(offset - r.position), byteCount);
        r.seek(offset);
        r.group(`Sample ${index + 1}`, () =>
            readSampleFields(r, offsets[index + 1] ?? end)
        );
    }
    if (r.remaining) r.read("Data", bytes(r.remaining), byteCount);
}

/** Read embedded PCM samples from a format 1 or 2 Sound Manager resource. */
export function decodeSound({data}: {data: Uint8Array}): DecodedSound {
    const {reader, frames, sampleRate, channels, bitsPerSample, littleEndian} =
        readSampledSound(data);
    return {
        sampleRate,
        channels,
        bitsPerSample,
        littleEndian,
        samples: reader.bytes(frames * channels * (bitsPerSample / 8)),
    };
}

/** Read playback metadata without accessing the sample payload. */
export function readSoundMetadata({data}: {data: Uint8Array}): {
    frames: number;
    sampleRate: number;
    channels: number;
} {
    const {frames, sampleRate, channels} = readSampledSound(data);
    return {frames, sampleRate, channels};
}

/** Write RIFF/WAVE PCM, converting big-endian 16-bit samples when needed. */
export function soundToWav(sound: DecodedSound): Uint8Array<ArrayBuffer> {
    const {sampleRate, channels, bitsPerSample, samples} = sound;
    const bytesPerFrame = channels * (bitsPerSample / 8);
    // RIFF chunks are word-aligned; the padding is excluded from the data size.
    const wav = new Uint8Array(
        WAV_HEADER_SIZE + samples.length + (samples.length % 2)
    );
    const view = new DataView(wav.buffer);
    wav.set(new TextEncoder().encode("RIFF"), 0);
    view.setUint32(4, wav.length - 8, true);
    wav.set(new TextEncoder().encode("WAVEfmt "), 8);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM.
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * bytesPerFrame, true);
    view.setUint16(32, bytesPerFrame, true);
    view.setUint16(34, bitsPerSample, true);
    wav.set(new TextEncoder().encode("data"), 36);
    view.setUint32(40, samples.length, true);
    if (bitsPerSample === 8 || sound.littleEndian) {
        wav.set(samples, WAV_HEADER_SIZE);
    } else {
        for (let i = 0; i < samples.length; i += 2) {
            wav[WAV_HEADER_SIZE + i] = samples[i + 1];
            wav[WAV_HEADER_SIZE + i + 1] = samples[i];
        }
    }
    return wav;
}

function readSampledSound(data: Uint8Array): {
    reader: BinaryReader;
    frames: number;
    sampleRate: number;
    channels: number;
    bitsPerSample: 8 | 16;
    littleEndian: boolean;
} {
    let reader = new BinaryReader(data);
    const format = reader.u16();
    if (format === 1) {
        const modifiers = reader.u16();
        if (modifiers > 1) {
            throw new Error("Multiple sound modifiers are not supported yet.");
        }
        if (modifiers) {
            const {synthesizer} = reader.read(SoundModifier);
            if (synthesizer !== SAMPLED_SYNTH) {
                throw new Error(
                    `Unsupported sound synthesizer: ${formatSynthesizer(synthesizer)}.`
                );
            }
        }
    } else if (format === 2) {
        reader.u16(); // Application reference count.
    } else {
        throw new Error(`Unsupported sound resource format: ${format}.`);
    }
    const count = reader.u16();
    let sampleOffset: number | undefined;
    for (let i = 0; i < count; i++) {
        const {command, param2} = reader.read(SoundCommand);
        const kind = command & ~DATA_OFFSET_FLAG;
        if (kind === 0) continue; // nullCmd.
        if (!SOUND_COMMAND_DEFS[kind]?.sampled) {
            throw new Error(
                "Synthesized sound command sequences are not supported yet."
            );
        }
        if (sampleOffset !== undefined) {
            throw new Error(
                "Multiple sampled sound commands are not supported yet."
            );
        }
        if (!(command & DATA_OFFSET_FLAG)) {
            throw new Error("Sound samples are stored outside this resource.");
        }
        sampleOffset = param2;
    }
    if (sampleOffset === undefined) {
        throw new Error("Synthesized sound commands are not supported yet.");
    }
    reader = reader.at(sampleOffset);
    const header = reader.read(SoundHeader);
    if (header.samplePtr) {
        throw new Error("Sound samples are stored outside this resource.");
    }
    let channels = 1;
    let frames = header.length;
    let bitsPerSample = 8;
    let littleEndian = false;
    if (header.encoding === EXTENDED_HEADER) {
        const extended = reader.read(ExtendedSoundHeaderTail);
        channels = header.length;
        frames = extended.numFrames;
        bitsPerSample = extended.sampleSize;
    } else if (header.encoding === COMPRESSED_HEADER) {
        // Sound.h, CmpSoundHeader: compressionID can be notCompressed (0),
        // or fixedCompression (-1) with a PCM format such as 'twos'/'sowt'.
        const compressed = reader.read(CompressedSoundHeaderTail);
        const fixedPcm =
            compressed.compressionID === FIXED_COMPRESSION &&
            (compressed.format === "twos" || compressed.format === "sowt");
        if (compressed.compressionID !== NOT_COMPRESSED && !fixedPcm) {
            throw new Error("Compressed sound samples are not supported yet.");
        }
        if (fixedPcm && compressed.sampleSize !== 16) {
            throw new Error(
                `Unsupported ${compressed.format} sample size: ${compressed.sampleSize} bits.`
            );
        }
        channels = header.length;
        frames = compressed.numFrames;
        bitsPerSample = compressed.sampleSize;
        littleEndian = fixedPcm && compressed.format === "sowt";
    } else if (header.encoding !== STANDARD_HEADER) {
        throw new Error(
            `Unsupported sound header encoding: ${header.encoding}.`
        );
    }
    if (bitsPerSample !== 8 && bitsPerSample !== 16) {
        throw new Error(
            `Unsupported sound sample size: ${bitsPerSample} bits.`
        );
    }
    const sampleBytes = frames * channels * (bitsPerSample / 8);
    if (sampleBytes > data.length - reader.position) {
        throw new Error("Sound sample data is truncated.");
    }
    return {
        reader,
        frames,
        sampleRate: Math.round(header.sampleRate / 65536),
        channels,
        bitsPerSample,
        littleEndian,
    };
}

function readSampleFields(r: FieldReader, end: number): string {
    const header = r.read("Header", SoundHeader);
    let channels = 1;
    let frames = header.length;
    let bits = 8;
    let compressed = false;
    if (header.encoding === EXTENDED_HEADER) {
        const extended = r.read("Extended header", ExtendedSoundHeaderTail);
        channels = header.length;
        frames = extended.numFrames;
        bits = extended.sampleSize;
    } else if (header.encoding === COMPRESSED_HEADER) {
        const compressedHeader = r.read(
            "Compressed header",
            CompressedSoundHeaderTail
        );
        channels = header.length;
        frames = compressedHeader.numFrames;
        bits = compressedHeader.sampleSize;
        compressed =
            compressedHeader.compressionID !== NOT_COMPRESSED &&
            !(
                compressedHeader.compressionID === FIXED_COMPRESSION &&
                (compressedHeader.format === "twos" ||
                    compressedHeader.format === "sowt")
            );
    } else if (header.encoding !== STANDARD_HEADER) {
        r.read("Data", bytes(end - r.position), byteCount);
        return `Unknown encoding ${hex(header.encoding)}`;
    }
    if (!header.samplePtr) {
        // Compressed numFrames may count packets rather than PCM frames.
        // Retain the encoded payload without guessing at the codec's layout.
        const length = compressed
            ? end - r.position
            : (frames * channels * bits) / 8;
        r.read(
            compressed ? "Compressed data" : "Sample data",
            bytes(length),
            byteCount
        );
    }
    const rate = (header.sampleRate / 65536).toLocaleString(undefined, {
        maximumFractionDigits: 2,
    });
    const channelLabel =
        channels === 1
            ? "Mono"
            : channels === 2
              ? "Stereo"
              : `${channels} channels`;
    return `${channelLabel} · ${rate} Hz · ${bits}-bit${compressed ? " · compressed" : ""}`;
}

function formatSynthesizer(value: number): string {
    return SYNTHESIZERS[value] ?? String(value);
}

// Sound.h: SndCommand, ModRef, SoundHeader, ExtSoundHeader. Inside Macintosh: Sound,
// Sound Manager, "The Sound Resource" and "Sound Header Records".
const SoundCommand = struct({command: u16, param1: i16, param2: u32});
const SoundModifier = struct({synthesizer: u16, initialization: u32});
const SoundHeader = struct({
    samplePtr: u32,
    length: u32, // numChannels in an extended header.
    sampleRate: u32,
    loopStart: u32,
    loopEnd: u32,
    encoding: u8,
    baseFrequency: u8,
});
const ExtendedSoundHeaderTail = struct({
    numFrames: u32,
    aiffSampleRate: bytes(10),
    markerChunk: u32,
    instrumentChunks: u32,
    aesRecording: u32,
    sampleSize: u16,
    reserved: bytes(14),
});
// Sound.h, CmpSoundHeader, following the common SoundHeader prefix.
const CompressedSoundHeaderTail = struct({
    numFrames: u32,
    aiffSampleRate: bytes(10),
    markerChunk: u32,
    format: OSType,
    reserved: u32,
    stateVars: u32,
    leftOverSamples: u32,
    compressionID: i16,
    packetSize: u16,
    synthesizerID: u16,
    sampleSize: u16,
});
const DATA_OFFSET_FLAG = 0x8000;
const SOUND_CMD = 80;
const BUFFER_CMD = 81;
const STANDARD_HEADER = 0;
const EXTENDED_HEADER = 0xff;
const COMPRESSED_HEADER = 0xfe;
const WAV_HEADER_SIZE = 44;
const SAMPLED_SYNTH = 5;
const NOT_COMPRESSED = 0;
const FIXED_COMPRESSION = -1;

const SYNTHESIZERS: Record<number, string> = {
    1: "Square wave",
    3: "Wave table",
    [SAMPLED_SYNTH]: "Sampled sound",
};

// Sound.h, sound command numbers. Sample commands reference a SoundHeader.
const SOUND_COMMAND_DEFS: Record<number, {label: string; sampled?: boolean}> = {
    0: {label: "No operation"},
    3: {label: "Stop sound"},
    4: {label: "Flush queue"},
    5: {label: "Initialize channel"},
    10: {label: "Wait"},
    11: {label: "Pause"},
    12: {label: "Resume"},
    13: {label: "Call completion routine"},
    14: {label: "Synchronize"},
    40: {label: "Play note"},
    41: {label: "Rest"},
    42: {label: "Set pitch"},
    43: {label: "Set amplitude"},
    44: {label: "Set timbre"},
    45: {label: "Get amplitude"},
    46: {label: "Set volume"},
    47: {label: "Get volume"},
    60: {label: "Load wave table"},
    [SOUND_CMD]: {label: "Install sample", sampled: true},
    [BUFFER_CMD]: {label: "Play sample", sampled: true},
    82: {label: "Set playback rate"},
    85: {label: "Get playback rate"},
};
