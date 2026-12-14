"""Measure changes between successive video frames without exporting images."""
import argparse
import csv
import json
from pathlib import Path
import subprocess

import numpy as np


CLIPS = ("CLOUDBURST", "UPDRAFT", "TAILWIND", "BLADE-STORM")
WIDTH, HEIGHT = 320, 180
FRAME_BYTES = WIDTH * HEIGHT * 3


def measure(clip, output):
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "frame=best_effort_timestamp_time", "-of", "json", str(clip),
    ]))
    frames = info["frames"]
    command = [
        "ffmpeg", "-v", "error", "-i", str(clip), "-map", "0:v:0",
        "-vf", f"scale={WIDTH}:{HEIGHT}:flags=area", "-fps_mode", "passthrough",
        "-pix_fmt", "rgb24", "-f", "rawvideo", "-",
    ]
    rows = []
    previous = None
    with subprocess.Popen(command, stdout=subprocess.PIPE) as decoder:
        for index, frame in enumerate(frames):
            data = decoder.stdout.read(FRAME_BYTES)
            if len(data) != FRAME_BYTES:
                raise ValueError(f"Missing video frame {index} in {clip.name}")
            image = np.frombuffer(data, np.uint8).reshape(HEIGHT, WIDTH, 3).astype(np.int16)
            if previous is None:
                previous = image
            diff = abs(image - previous).mean(axis=2)
            regions = (diff, diff[32:105, 83:237], diff[:, :46], diff[107:168])
            r, g, b = image.transpose(2, 0, 1)
            cyan = (g - r > 26) & (b - r > 26) & (g > 160) & (b > 160)
            rows.append([
                index, float(frame["best_effort_timestamp_time"]),
                *(round(region.mean(), 3) for region in regions), int(cyan.sum()),
            ])
            previous = image
        if decoder.stdout.read(1) or decoder.wait() or not rows:
            raise ValueError(f"Frame count or decode error for {clip.name}")
    with output.open("x", newline="", encoding="utf-8") as stream:
        writer = csv.writer(stream)
        writer.writerow(["frame", "t", "delta", "world", "periphery", "bottom", "cyan"])
        writer.writerows(rows)
    print(clip.name, len(rows))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the four MP4 files")
    parser.add_argument("output", type=Path, help="Output directory for new CSVs")
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    for name in CLIPS:
        measure(args.source.resolve() / (name + ".mp4"), args.output / (name + ".csv"))
