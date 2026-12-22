/**
 * Core application state and persisted settings.
 *
 * A single source of truth that the other modules read and mutate. Settings are
 * backed by localStorage; helpers here own both the in-memory value and its
 * persistence so callers never have to touch storage directly.
 */

import {
  BG_OPACITY,
  DEFAULT_TRANSLATOR,
  DisplayMode,
  FONT,
  isDisplayMode,
  isTargetLang,
  isViewMode,
  SPEED,
  STORAGE_KEYS,
  TranslatorProvider,
  ViewMode,
} from "./config";
import { clamp, readStorage, writeStorage } from "./utils";

export interface AppState {
  video: HTMLVideoElement | null;
  track: TextTrack | null;
  cues: TextTrackCue[];
  /** TTML cue confirmed by the caption currently rendered by TV 2 Play. */
  activeCue: TextTrackCue | null;
}

export const state: AppState = {
  video: null,
  track: null,
  cues: [],
  activeCue: null,
};

export const clampFont = (n: number): number => clamp(n, FONT.min, FONT.max);
export const clampSpeed = (n: number): number => clamp(n, SPEED.min, SPEED.max);
export const clampBgOpacity = (n: number): number =>
  clamp(Math.round(n), BG_OPACITY.min, BG_OPACITY.max);

export interface Settings {
  targetLang: string;
  displayMode: DisplayMode;
  viewMode: ViewMode;
  fontSize: number;
  playbackRate: number;
  translator: TranslatorProvider;
  deeplApiKey: string;
  /** Single-line view: draw our own selectable caption (also in Original mode). */
  selectableCaptions: boolean;
  /** Background opacity, in percent (see BG_OPACITY). */
  bgOpacity: number;
}

export const settings: Settings = {
  targetLang: readTargetLang(),
  displayMode: readDisplayMode(),
  viewMode: readViewMode(),
  fontSize: clampFont(parseInt(readStorage(STORAGE_KEYS.fontSize) || "", 10) || FONT.default),
  playbackRate: clampSpeed(parseFloat(readStorage(STORAGE_KEYS.playbackRate) || "") || SPEED.default),
  translator: readStorage(STORAGE_KEYS.translator) === "deepl" ? "deepl" : DEFAULT_TRANSLATOR,
  deeplApiKey: readStorage(STORAGE_KEYS.deeplApiKey) || "",
  selectableCaptions: readStorage(STORAGE_KEYS.selectableCaptions) === "true",
  bgOpacity: readBgOpacity(),
};

function readBgOpacity(): number {
  const value = parseInt(readStorage(STORAGE_KEYS.bgOpacity) || "", 10);
  return Number.isFinite(value) ? clampBgOpacity(value) : BG_OPACITY.default;
}

export function setSelectableCaptions(enabled: boolean): void {
  settings.selectableCaptions = enabled;
  writeStorage(STORAGE_KEYS.selectableCaptions, String(enabled));
}

export function setBgOpacity(percent: number): void {
  settings.bgOpacity = clampBgOpacity(percent);
  writeStorage(STORAGE_KEYS.bgOpacity, String(settings.bgOpacity));
}

/**
 * Single-line view draws its own caption (instead of TV 2's) whenever a
 * translation is shown or the user asked for selectable captions.
 */
export const usesOwnSingleCaption = (): boolean =>
  isTranslationActive() || settings.selectableCaptions;

function readTargetLang(): string {
  const value = readStorage(STORAGE_KEYS.targetLang);
  return isTargetLang(value) ? value : "off";
}

function readDisplayMode(): DisplayMode {
  const value = readStorage(STORAGE_KEYS.displayMode);
  return isDisplayMode(value) ? value : "original";
}

function readViewMode(): ViewMode {
  const value = readStorage(STORAGE_KEYS.viewMode);
  return isViewMode(value) ? value : "rolling";
}

export function setTranslator(provider: TranslatorProvider): void {
  settings.translator = provider;
  writeStorage(STORAGE_KEYS.translator, provider);
}

export function setDeeplApiKey(key: string): void {
  settings.deeplApiKey = key;
  writeStorage(STORAGE_KEYS.deeplApiKey, key);
}

export function setTargetLang(lang: string): void {
  settings.targetLang = lang;
  writeStorage(STORAGE_KEYS.targetLang, lang);
}

export function setDisplayMode(mode: DisplayMode): void {
  settings.displayMode = mode;
  writeStorage(STORAGE_KEYS.displayMode, mode);
}

export function setViewMode(mode: ViewMode): void {
  settings.viewMode = mode;
  writeStorage(STORAGE_KEYS.viewMode, mode);
}

export function setFontSize(size: number): void {
  settings.fontSize = clampFont(size);
  writeStorage(STORAGE_KEYS.fontSize, String(settings.fontSize));
}

/** True when translation output should be requested/shown at all. */
export const isTranslationActive = (): boolean =>
  settings.targetLang !== "off" &&
  settings.displayMode !== "original";

/** Source language of the current track (base code), defaulting to Norwegian. */
export function detectSourceLang(): string {
  const lang = (state.track?.language || "").toLowerCase();
  if (lang) return lang.split("-")[0] || lang;
  return "no";
}

/** Apply the chosen playback rate to the current video and persist it. */
export function applyPlaybackRate(): void {
  if (state.video) {
    try {
      state.video.playbackRate = settings.playbackRate;
    } catch {
      // ignore
    }
  }
  writeStorage(STORAGE_KEYS.playbackRate, String(settings.playbackRate));
}

export function setPlaybackRate(rate: number): void {
  settings.playbackRate = clampSpeed(rate);
  applyPlaybackRate();
}
