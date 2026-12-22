// Real-GPU Chromium: tools/shot.mjs options minus --enable-features=Vulkan, which loses the WebGL context after ~1s headless.
import { chromium } from 'playwright';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
export const root = path.resolve(import.meta.dirname, '../..');
const base = path.join(os.homedir(), '.cache/ms-playwright/chromium-1248/');
export const exe = process.env.CHROMIUM ?? base + (fs.existsSync(base + 'chrome-linux64') ? 'chrome-linux64' : 'chrome-linux') + '/chrome';
export const gpuArgs = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--headless=new'];
export const launch = (extra = []) => chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, ...extra] });
export const BASE = process.env.WM_URL ?? 'http://127.0.0.1:5188/';
