import {useEffect, useRef, useState} from "react";
import classNames from "classnames";
import {Button} from "@/controls/Button";
import {useToast} from "@/lib/toast";
import {type ResourceLoadEvent} from "@/emulator/common/resource-events";
import {type ResourceReactPreview} from "@/emulator/ui/resource-preview";
import {
    decodeSound,
    readSoundMetadata,
    soundToWav,
} from "@/emulator/common/toolbox/resources/sounds";
import "@/app/resources/ResourceSoundPreview.css";

export function createSoundPreview(
    event: ResourceLoadEvent
): ResourceReactPreview {
    const sound = readSoundMetadata(event);
    const {frames} = sound;
    const duration = (frames / sound.sampleRate).toLocaleString(undefined, {
        maximumFractionDigits: 2,
    });
    const rate = (sound.sampleRate / 1000).toLocaleString(undefined, {
        maximumFractionDigits: 1,
    });
    const channels =
        sound.channels === 1
            ? "Mono"
            : sound.channels === 2
              ? "Stereo"
              : `${sound.channels} channels`;
    let wav: Blob | undefined;
    const getWav = () =>
        (wav ??= new Blob([soundToWav(decodeSound(event))], {
            type: "audio/wav",
        }));
    return {
        element: <ResourceSoundPreview getWav={getWav} />,
        thumbnail: <ResourceSoundPreview getWav={getWav} thumbnail />,
        metadata: `${duration} s · ${rate} kHz · ${channels}`,
        download: {getBlob: getWav, extension: "wav", label: "Sound"},
    };
}

function ResourceSoundPreview({
    getWav,
    thumbnail = false,
}: {
    getWav: () => Blob;
    thumbnail?: boolean;
}) {
    const {playing, toggle} = useSoundPlayback(getWav);
    return (
        <Button
            type="button"
            className={classNames("ResourceSoundPreview", {
                "ResourceSoundPreview-Thumbnail": thumbnail,
            })}
            title={playing ? "Pause sound" : "Play sound"}
            onClick={event => {
                event.stopPropagation();
                void toggle();
            }}>
            {thumbnail ? (playing ? "Ⅱ" : "▶") : playing ? "Pause" : "Play"}
        </Button>
    );
}

function useSoundPlayback(getWav: () => Blob) {
    const audio = useRef<HTMLAudioElement>();
    const [playing, setPlaying] = useState(false);
    const showToast = useToast();
    useEffect(() => {
        setPlaying(false);
        return () => {
            const current = audio.current;
            if (!current) return;
            current.onplay = current.onpause = current.onended = null;
            current.pause();
            URL.revokeObjectURL(current.src);
            if (activeAudio === current) activeAudio = undefined;
            audio.current = undefined;
        };
    }, [getWav]);

    async function toggle() {
        try {
            let current = audio.current;
            if (!current) {
                current = new Audio(URL.createObjectURL(getWav()));
                current.onplay = () => setPlaying(true);
                current.onpause = current.onended = () => setPlaying(false);
                audio.current = current;
            }
            if (!current.paused) {
                current.pause();
                return;
            }
            if (activeAudio !== current) activeAudio?.pause();
            activeAudio = current;
            await current.play();
        } catch (error) {
            // Pausing or unmounting while play() is pending is intentional.
            if (error instanceof DOMException && error.name === "AbortError")
                return;
            console.error("Could not play resource sound", error);
            showToast("Could not play sound.");
        }
    }
    return {playing, toggle};
}

let activeAudio: HTMLAudioElement | undefined;
