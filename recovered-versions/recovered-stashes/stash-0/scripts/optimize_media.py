#!/usr/bin/env python3
"""
Media Optimizer for Portfolio
Converts images to WebP and videos to WebM, and generates WebP posters for videos.
Usage: python3 scripts/optimize_media.py [folder]
"""

import json
import re
import subprocess
import sys
from pathlib import Path

# File extensions
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".tif"}
VIDEO_EXTS = {".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".m4v", ".mpg", ".mpeg"}


def check_ffmpeg_tools():
    try:
        subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        subprocess.run(["ffprobe", "-version"], capture_output=True, check=True)
        return True
    except (subprocess.CalledProcessError, FileNotFoundError):
        return False


def get_duration(file_path):
    """Get media duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "quiet",
        "-print_format",
        "json",
        "-show_format",
        str(file_path),
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, check=True)
        data = json.loads(result.stdout)
        return float(data["format"]["duration"])
    except Exception:
        return None


def print_progress(percent, width=30):
    """Print a simple ASCII progress bar."""
    filled = int(width * percent / 100)
    bar = "#" * filled + "-" * (width - filled)
    print(f"\r  [{bar}] {percent:5.1f}%", end="", flush=True)


def convert_with_progress(input_path, output_path, is_video=False):
    """Convert media and return (success: bool, error: str|None)."""
    duration = get_duration(input_path)

    if is_video:
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-c:v",
            "libvpx-vp9",
            "-crf",
            "30",
            "-b:v",
            "0",
            "-c:a",
            "libopus",
            "-b:a",
            "128k",
            "-cpu-used",
            "2",
            "-progress",
            "pipe:1",
            "-loglevel",
            "error",
            str(output_path),
        ]
    else:
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-q:v",
            "80",
            "-compression_level",
            "4",
            "-progress",
            "pipe:1",
            "-loglevel",
            "error",
            str(output_path),
        ]

    process = subprocess.Popen(
        cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True
    )

    time_pattern = re.compile(r"out_time_ms=(\d+)")

    while True:
        line = process.stdout.readline()
        if not line and process.poll() is not None:
            break

        match = time_pattern.search(line)
        if match and duration:
            current_ms = int(match.group(1))
            current_sec = current_ms / 1_000_000
            percent = min(100, (current_sec / duration) * 100)
            print_progress(percent)

    _, stderr = process.communicate()
    print_progress(100)
    print()

    if process.returncode != 0:
        return False, stderr.strip() or "ffmpeg conversion failed"
    return True, None


def generate_video_poster(input_video_path, poster_output_path):
    """Generate a WebP poster named with _poster suffix for a video."""
    duration = get_duration(input_video_path) or 0
    timestamp = 1.0 if duration > 2 else 0.0

    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{timestamp:.2f}",
        "-i",
        str(input_video_path),
        "-frames:v",
        "1",
        "-q:v",
        "80",
        "-compression_level",
        "4",
        str(poster_output_path),
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        return False, result.stderr.strip() or "poster generation failed"
    return True, None


def clean_dragged_path(raw_path):
    cleaned = raw_path.strip().strip("'\"").rstrip()
    return cleaned.replace("\\ ", " ")


def main():
    print()
    print("Media Optimizer")
    print("-" * 50)

    if not check_ffmpeg_tools():
        print("Error: ffmpeg/ffprobe is not installed.")
        print("Install with: brew install ffmpeg")
        sys.exit(1)

    if len(sys.argv) >= 2:
        folder_path = clean_dragged_path(sys.argv[1])
    else:
        folder_path = clean_dragged_path(input("Drag folder here and press Enter: "))

    if not folder_path:
        print("Error: No folder specified.")
        sys.exit(1)

    input_dir = Path(folder_path).resolve()
    if not input_dir.is_dir():
        print(f"Error: '{input_dir}' is not a valid directory.")
        sys.exit(1)

    output_dir = input_dir.parent / f"{input_dir.name}_Optimized"

    all_files = []
    for file_path in input_dir.rglob("*"):
        if file_path.is_file():
            ext = file_path.suffix.lower()
            if ext in IMAGE_EXTS or ext in VIDEO_EXTS:
                all_files.append(file_path)

    total_files = len(all_files)

    print()
    print(f"Input:  {input_dir}")
    print(f"Output: {output_dir}")
    print(f"Files:  {total_files}")
    print("-" * 50)

    if total_files == 0:
        print("No media files found.")
        sys.exit(0)

    output_dir.mkdir(parents=True, exist_ok=True)

    images_converted = 0
    videos_converted = 0
    posters_generated = 0
    skipped_existing = 0
    failures = []

    for idx, file_path in enumerate(all_files, 1):
        ext = file_path.suffix.lower()
        rel_path = file_path.relative_to(input_dir)

        if ext in IMAGE_EXTS:
            out_path = output_dir / rel_path.with_suffix(".webp")
            out_path.parent.mkdir(parents=True, exist_ok=True)
            if out_path.exists():
                skipped_existing += 1
                print(f"[{idx}/{total_files}] Skip image (exists): {rel_path}")
                continue
            print(f"[{idx}/{total_files}] Image: {rel_path}")
            ok, err = convert_with_progress(file_path, out_path, is_video=False)
            if ok:
                images_converted += 1
            else:
                failures.append((str(rel_path), err))
                print(f"  Error: {err}")

        elif ext in VIDEO_EXTS:
            out_path = output_dir / rel_path.with_suffix(".webm")
            poster_out_path = out_path.with_name(f"{out_path.stem}_poster.webp")
            out_path.parent.mkdir(parents=True, exist_ok=True)
            if out_path.exists():
                skipped_existing += 1
                print(f"[{idx}/{total_files}] Skip video (exists): {rel_path}")
            else:
                print(f"[{idx}/{total_files}] Video: {rel_path}")
                ok, err = convert_with_progress(file_path, out_path, is_video=True)
                if ok:
                    videos_converted += 1
                else:
                    failures.append((str(rel_path), err))
                    print(f"  Error: {err}")
                    continue

            if poster_out_path.exists():
                skipped_existing += 1
                print(f"  Skip poster (exists): {poster_out_path.name}")
            else:
                poster_ok, poster_err = generate_video_poster(file_path, poster_out_path)
                if poster_ok:
                    posters_generated += 1
                    print(f"  Poster: {poster_out_path.name}")
                else:
                    failures.append((f"{rel_path} (poster)", poster_err))
                    print(f"  Poster error: {poster_err}")

    print()
    print("-" * 50)
    print(
        f"Done! {images_converted} images, {videos_converted} videos, {posters_generated} posters generated, {skipped_existing} skipped."
    )
    print(f"Output: {output_dir}")
    if failures:
        print(f"Failures: {len(failures)}")
        for file_name, error in failures:
            print(f"  - {file_name}: {error}")
    print("-" * 50)


if __name__ == "__main__":
    main()
