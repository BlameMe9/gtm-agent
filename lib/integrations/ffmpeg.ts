import { execFile } from "child_process";
import { promisify } from "util";
import { logger } from "@/lib/logger";

const execFileAsync = promisify(execFile);

const FFMPEG_PATH = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE_PATH = process.env.FFPROBE_PATH ?? "ffprobe";

export interface VideoProbe {
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  bitrate: number;
}

export interface SceneChange {
  timestampSeconds: number;
  score: number;
}

export async function probeVideo(inputPath: string): Promise<VideoProbe> {
  logger.debug("Probing video", { inputPath });

  const { stdout } = await execFileAsync(FFPROBE_PATH, [
    "-v", "quiet",
    "-print_format", "json",
    "-show_format",
    "-show_streams",
    inputPath,
  ]);

  const data = JSON.parse(stdout) as {
    format?: { duration?: string; bit_rate?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
    }>;
  };

  const videoStream = data.streams?.find((s) => s.codec_type === "video");

  if (!videoStream) {
    throw new Error(`No video stream found in ${inputPath}`);
  }

  const fpsRaw = videoStream.r_frame_rate ?? "30/1";
  const [num, den] = fpsRaw.split("/").map(Number);
  const fps = den ? num / den : num;

  return {
    durationSeconds: parseFloat(data.format?.duration ?? "0"),
    width: videoStream.width ?? 0,
    height: videoStream.height ?? 0,
    fps: Math.round(fps * 100) / 100,
    codec: videoStream.codec_name ?? "unknown",
    bitrate: parseInt(data.format?.bit_rate ?? "0", 10),
  };
}

export async function detectSceneChanges(
  inputPath: string,
  threshold: number = 0.3,
): Promise<SceneChange[]> {
  logger.debug("Detecting scene changes", { inputPath, threshold });

  const { stderr } = await execFileAsync(FFMPEG_PATH, [
    "-i", inputPath,
    "-filter:v", `select='gt(scene,${threshold})',showinfo`,
    "-f", "null",
    "-",
  ]);

  const scenes: SceneChange[] = [];
  const regex = /pts_time:(\d+\.?\d*)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(stderr)) !== null) {
    scenes.push({
      timestampSeconds: parseFloat(match[1]),
      score: threshold,
    });
  }

  logger.debug("Scene changes detected", { count: scenes.length });
  return scenes;
}

export async function extractSegment(
  inputPath: string,
  outputPath: string,
  startSeconds: number,
  durationSeconds: number,
): Promise<void> {
  logger.info("Extracting video segment", {
    inputPath,
    outputPath,
    startSeconds,
    durationSeconds,
  });

  await execFileAsync(FFMPEG_PATH, [
    "-i", inputPath,
    "-ss", startSeconds.toString(),
    "-t", durationSeconds.toString(),
    "-c", "copy",
    "-y",
    outputPath,
  ]);

  logger.info("Segment extracted", { outputPath });
}

export async function concatVideos(
  inputPaths: string[],
  outputPath: string,
): Promise<void> {
  logger.info("Concatenating videos", { count: inputPaths.length, outputPath });

  const filterParts = inputPaths.map((_, i) => `[${i}:v][${i}:a]`).join("");
  const filterComplex = `${filterParts}concat=n=${inputPaths.length}:v=1:a=1[outv][outa]`;

  const inputArgs = inputPaths.flatMap((p) => ["-i", p]);

  await execFileAsync(FFMPEG_PATH, [
    ...inputArgs,
    "-filter_complex", filterComplex,
    "-map", "[outv]",
    "-map", "[outa]",
    "-y",
    outputPath,
  ]);

  logger.info("Concatenation complete", { outputPath });
}

export async function addTextOverlay(
  inputPath: string,
  outputPath: string,
  text: string,
  options: {
    fontSize?: number;
    fontColor?: string;
    position?: "top" | "center" | "bottom";
    startSeconds?: number;
    endSeconds?: number;
  } = {},
): Promise<void> {
  const {
    fontSize = 48,
    fontColor = "white",
    position = "bottom",
    startSeconds,
    endSeconds,
  } = options;

  const yPos = position === "top" ? "50" : position === "center" ? "(h-text_h)/2" : "h-text_h-50";

  let enableClause = "";
  if (startSeconds !== undefined && endSeconds !== undefined) {
    enableClause = `:enable='between(t,${startSeconds},${endSeconds})'`;
  }

  const drawText = `drawtext=text='${text.replace(/'/g, "\\'")}':fontsize=${fontSize}:fontcolor=${fontColor}:x=(w-text_w)/2:y=${yPos}${enableClause}`;

  await execFileAsync(FFMPEG_PATH, [
    "-i", inputPath,
    "-vf", drawText,
    "-codec:a", "copy",
    "-y",
    outputPath,
  ]);
}

export async function normalizeToVertical(
  inputPath: string,
  outputPath: string,
  width: number = 1080,
  height: number = 1920,
): Promise<void> {
  logger.info("Normalizing to vertical", { inputPath, width, height });

  await execFileAsync(FFMPEG_PATH, [
    "-i", inputPath,
    "-vf", `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black`,
    "-codec:a", "copy",
    "-y",
    outputPath,
  ]);
}
