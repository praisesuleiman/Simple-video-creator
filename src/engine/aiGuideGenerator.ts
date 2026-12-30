import {
  ANIMATION_OPTIONS,
  ASPECT_PRESETS,
  BLUR_MODE_OPTIONS,
  BUBBLE_STYLE_OPTIONS,
  PARTICLE_OPTIONS,
  TRANSITION_OPTIONS,
} from '../types/editor';
import type { MediaAsset, ProjectState } from '../types/editor';
import { getClipTrackId, getVideoTracks } from './canvasRenderer';

export interface AiGuideOptions {
  includeProject: boolean;
  project: ProjectState;
  assets: MediaAsset[];
}

function escapeMdCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sanitizeFilename(name: string): string {
  const cleaned = (name || 'presentation')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'presentation';
}

export function getAiGuideFilename(includeProject: boolean, projectName: string): string {
  return includeProject
    ? `${sanitizeFilename(projectName)}-ai-guide.md`
    : 'slidereel-ai-guide.md';
}

function buildStarterExampleJson(): string {
  const example = {
    version: 1,
    project: {
      id: 'starter-project',
      name: 'Demo Storyboard',
      aspectPreset: '16:9-1080p',
      backgroundColor: '#0B0E14',
      videoTracks: [
        { id: 'video-fx', name: 'Slides 2', hidden: false },
        { id: 'video-1', name: 'Slides 1', hidden: false },
      ],
      videoClips: [
        {
          id: 'vclip-1',
          assetId: 'img-1',
          trackId: 'video-1',
          startTime: 0,
          duration: 4.5,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          fitMode: 'cover',
          animationType: 'ken-burns',
          animationIntensity: 0.35,
          fadeInDuration: 0.6,
          fadeOutDuration: 0,
          transitionInType: 'fade',
          transitionOutType: 'none',
          transitionInFadeBlend: false,
          transitionOutFadeBlend: false,
          chainGroupId: 'chain-1',
          titleOverlay: {
            enabled: false,
            title: 'Slide Title',
            subtitle: 'Supporting subtitle text',
            position: 'bottom-left',
            fontSize: 56,
            textColor: '#F8FAFC',
            showScrim: true,
          },
        },
        {
          id: 'vclip-2',
          assetId: 'img-1',
          trackId: 'video-1',
          startTime: 4.5,
          duration: 4,
          scale: 1.65,
          offsetX: -12,
          offsetY: -8,
          fitMode: 'cover',
          animationType: 'none',
          animationIntensity: 0.4,
          fadeInDuration: 0,
          fadeOutDuration: 0.7,
          transitionInType: 'none',
          transitionOutType: 'fade',
          transitionInFadeBlend: false,
          transitionOutFadeBlend: false,
          chainGroupId: 'chain-1',
          reframeDuration: 0.9,
          titleOverlay: {
            enabled: false,
            title: 'Slide Title',
            subtitle: 'Supporting subtitle text',
            position: 'bottom-left',
            fontSize: 56,
            textColor: '#F8FAFC',
            showScrim: true,
          },
        },
        {
          id: 'fx-blur-1',
          assetId: '__fx_blur',
          trackId: 'video-fx',
          clipKind: 'blur',
          blurConfig: {
            mode: 'vignette',
            strength: 18,
            opacity: 0.9,
            focusSize: 44,
            tintColor: '#E0F2FE',
            tintOpacity: 0.1,
          },
          startTime: 0,
          duration: 4,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          fitMode: 'cover',
          animationType: 'none',
          animationIntensity: 0.4,
          fadeInDuration: 0.5,
          fadeOutDuration: 0.5,
          transitionInType: 'fade',
          transitionOutType: 'fade',
          transitionInFadeBlend: false,
          transitionOutFadeBlend: false,
          titleOverlay: {
            enabled: false,
            title: '',
            subtitle: '',
            position: 'bottom-left',
            fontSize: 56,
            textColor: '#F8FAFC',
            showScrim: true,
          },
        },
        {
          id: 'fx-rain-1',
          assetId: '__fx_rain',
          trackId: 'video-fx',
          clipKind: 'particle',
          particleConfig: {
            type: 'rain',
            density: 65,
            speed: 1.6,
            slantAngle: 18,
            breeze: 18,
            size: 1.0,
            opacity: 0.72,
            colorTint: '',
            seed: 4219,
          },
          startTime: 0,
          duration: 8.5,
          scale: 1,
          offsetX: 0,
          offsetY: 0,
          fitMode: 'cover',
          animationType: 'none',
          animationIntensity: 0.4,
          fadeInDuration: 0.6,
          fadeOutDuration: 0.6,
          transitionInType: 'fade',
          transitionOutType: 'fade',
          transitionInFadeBlend: false,
          transitionOutFadeBlend: false,
          titleOverlay: {
            enabled: false,
            title: '',
            subtitle: '',
            position: 'bottom-left',
            fontSize: 56,
            textColor: '#F8FAFC',
            showScrim: true,
          },
        },
      ],
      bubbleClips: [
        {
          id: 'bubble-1',
          style: 'round',
          startTime: 1.0,
          duration: 3.5,
          x: 68,
          y: 26,
          width: 30,
          height: 18,
          cornerRadius: 40,
          rotation: 0,
          pointerAngle: 130,
          pointerLength: 14,
          text: 'Did you hear that?',
          fontSize: 40,
          fontWeight: 'bold',
          fontStyle: 'normal',
          textAlign: 'center',
          textColor: '#0F172A',
          fillColor: '#FFFFFF',
          fillOpacity: 1,
          borderColor: '#0F172A',
          borderWidth: 5,
          animInType: 'pop',
          animInDuration: 0.28,
          animOutType: 'fade',
          animOutDuration: 0.25,
        },
      ],
      bubbleTrackHidden: false,
      audioTracks: [{ id: 'audio-1', name: 'Audio 1', muted: false }],
      audioClips: [
        {
          id: 'aclip-1',
          assetId: 'aud-1',
          trackId: 'audio-1',
          startTime: 0,
          duration: 8.5,
          trimStart: 0,
          volume: 0.85,
          fadeInDuration: 0.5,
          fadeOutDuration: 0.8,
          muted: false,
        },
      ],
      updatedAt: 1735500000000,
    },
    assets: [
      {
        id: 'img-1',
        name: 'opening-scene.png',
        type: 'image',
        mimeType: 'image/png',
        size: 184320,
        duration: 0,
        width: 1920,
        height: 1080,
        dataUrl: '<KEEP_EXISTING_BASE64_DATA_URL_OR_EMBED_FILE>',
      },
      {
        id: 'aud-1',
        name: 'narration.mp3',
        type: 'audio',
        mimeType: 'audio/mpeg',
        size: 245760,
        duration: 8.5,
        dataUrl: '<KEEP_EXISTING_BASE64_DATA_URL_OR_EMBED_FILE>',
      },
    ],
  };

  return JSON.stringify(example, null, 2);
}

function buildCurrentProjectSection(project: ProjectState, assets: MediaAsset[]): string {
  const videoTracks = getVideoTracks(project);
  const audioTracks =
    project.audioTracks && project.audioTracks.length > 0
      ? project.audioTracks
      : [{ id: 'audio-1', name: 'Audio 1', muted: false }];

  const imageAssets = assets.filter((a) => a.type === 'image');
  const audioAssets = assets.filter((a) => a.type === 'audio');
  const assetMap = new Map(assets.map((a) => [a.id, a]));

  const lines: string[] = [
    '---',
    '',
    '## Current Project Snapshot',
    '',
    '> Raw `dataUrl` base64 strings are intentionally omitted here to keep this prompt compact. When editing the actual `.slidereel` file, match assets by `id` and preserve every `dataUrl` verbatim.',
    '',
    `- **Project Name**: ${project.name}`,
    `- **Project ID**: \`${project.id}\``,
    `- **Aspect Preset**: \`${project.aspectPreset}\` (${ASPECT_PRESETS[project.aspectPreset]?.width ?? 1920}×${ASPECT_PRESETS[project.aspectPreset]?.height ?? 1080})`,
    `- **Background Color**: \`${project.backgroundColor}\``,
    `- **Bubble Track Hidden**: \`${Boolean(project.bubbleTrackHidden)}\``,
    '',
    '### Layer Tracks',
    '',
    '**Slides Tracks (top index renders in front):**',
    '',
    '| Layer Order | Track ID | Name | Hidden |',
    '| --- | --- | --- | --- |',
    ...videoTracks.map(
      (t, idx) =>
        `| ${idx === 0 ? `${idx} (Front)` : idx === videoTracks.length - 1 ? `${idx} (Back)` : `${idx}`} | \`${t.id}\` | ${escapeMdCell(t.name)} | \`${t.hidden}\` |`
    ),
    '',
    '**Audio Tracks:**',
    '',
    '| Track ID | Name | Muted |',
    '| --- | --- | --- |',
    ...audioTracks.map(
      (t) => `| \`${t.id}\` | ${escapeMdCell(t.name)} | \`${t.muted}\` |`
    ),
    '',
    '### Loaded Image Assets',
    '',
  ];

  if (imageAssets.length === 0) {
    lines.push('_No images loaded yet._', '');
  } else {
    lines.push(
      '| Asset ID | Filename | MIME | Dimensions | Size |',
      '| --- | --- | --- | --- | --- |',
      ...imageAssets.map(
        (a) =>
          `| \`${a.id}\` | ${escapeMdCell(a.name)} | \`${a.mimeType}\` | ${a.width ?? '?'}×${a.height ?? '?'} | ${formatBytes(a.size)} |`
      ),
      ''
    );
  }

  lines.push('### Loaded Audio Assets', '');
  if (audioAssets.length === 0) {
    lines.push('_No audio files loaded yet._', '');
  } else {
    lines.push(
      '| Asset ID | Filename | MIME | Duration (sec) | Size |',
      '| --- | --- | --- | --- | --- |',
      ...audioAssets.map(
        (a) =>
          `| \`${a.id}\` | ${escapeMdCell(a.name)} | \`${a.mimeType}\` | ${a.duration.toFixed(2)} | ${formatBytes(a.size)} |`
      ),
      ''
    );
  }

  lines.push('### Current Timeline Clips', '');
  if (
    project.videoClips.length === 0 &&
    (project.bubbleClips?.length ?? 0) === 0 &&
    project.audioClips.length === 0
  ) {
    lines.push('_Timeline is currently empty._', '');
  } else {
    if (project.videoClips.length > 0) {
      lines.push(
        '**Slides & Effect Clips (`videoClips`):**',
        '',
        '| Clip ID | Track ID | Kind | Asset / Effect | Start (s) | Dur (s) | Details |',
        '| --- | --- | --- | --- | --- | --- | --- |',
        ...[...project.videoClips]
          .sort((a, b) => a.startTime - b.startTime)
          .map((c) => {
            const tid = getClipTrackId(c, videoTracks);
            if (c.clipKind === 'particle') {
              const p = c.particleConfig;
              return `| \`${c.id}\` | \`${tid}\` | \`particle\` | \`${p?.type ?? 'rain'}\` | ${c.startTime.toFixed(2)} | ${c.duration.toFixed(2)} | slant ${p?.slantAngle ?? 0}°, breeze ${p?.breeze ?? 0}%, density ${p?.density ?? 0}% |`;
            }
            if (c.clipKind === 'blur') {
              const b = c.blurConfig;
              return `| \`${c.id}\` | \`${tid}\` | \`blur\` | \`${b?.mode ?? 'full'}\` | ${c.startTime.toFixed(2)} | ${c.duration.toFixed(2)} | strength ${b?.strength ?? 14}px, opacity ${Math.round((b?.opacity ?? 1) * 100)}% |`;
            }
            const name = assetMap.get(c.assetId)?.name ?? c.assetId;
            const chainNote = c.chainGroupId ? `, chain \`${c.chainGroupId}\`` : '';
            return `| \`${c.id}\` | \`${tid}\` | \`image\` | ${escapeMdCell(name)} (\`${c.assetId}\`) | ${c.startTime.toFixed(2)} | ${c.duration.toFixed(2)} | scale ${Math.round(c.scale * 100)}%, anim \`${c.animationType}\`${chainNote} |`;
          }),
        ''
      );
    }

    const bubbles = project.bubbleClips ?? [];
    if (bubbles.length > 0) {
      lines.push(
        '**Speech Bubbles & Comic SFX (`bubbleClips`):**',
        '',
        '| Clip ID | Style | Start (s) | Dur (s) | Pos (x, y) | Text |',
        '| --- | --- | --- | --- | --- | --- |',
        ...[...bubbles]
          .sort((a, b) => a.startTime - b.startTime)
          .map(
            (b) =>
              `| \`${b.id}\` | \`${b.style}\` | ${b.startTime.toFixed(2)} | ${b.duration.toFixed(2)} | (${b.x.toFixed(0)}%, ${b.y.toFixed(0)}%) | ${escapeMdCell(b.text.slice(0, 48))} |`
          ),
        ''
      );
    }

    if (project.audioClips.length > 0) {
      lines.push(
        '**Audio Clips (`audioClips`):**',
        '',
        '| Clip ID | Track ID | Audio Asset | Start (s) | Dur (s) | Trim (s) | Vol | Muted |',
        '| --- | --- | --- | --- | --- | --- | --- | --- |',
        ...[...project.audioClips]
          .sort((a, b) => a.startTime - b.startTime)
          .map((a) => {
            const name = assetMap.get(a.assetId)?.name ?? a.assetId;
            const tid = a.trackId ?? audioTracks[0].id;
            return `| \`${a.id}\` | \`${tid}\` | ${escapeMdCell(name)} (\`${a.assetId}\`) | ${a.startTime.toFixed(2)} | ${a.duration.toFixed(2)} | ${a.trimStart.toFixed(2)} | ${Math.round(a.volume * 100)}% | \`${a.muted}\` |`;
          }),
        ''
      );
    }
  }

  return lines.join('\n');
}

export function buildAiGuideMarkdown(options: AiGuideOptions): string {
  const aspectList = Object.values(ASPECT_PRESETS)
    .map((p) => `- \`${p.id}\` — ${p.label} (${p.width}×${p.height})`)
    .join('\n');

  const animationList = ANIMATION_OPTIONS.map((o) => `\`${o.value}\``).join(', ');
  const transitionList = TRANSITION_OPTIONS.map((o) => `\`${o.value}\``).join(', ');
  const bubbleList = BUBBLE_STYLE_OPTIONS.map(
    (o) => `- \`${o.value}\` — ${o.label} (${o.hasPointer ? 'has pointer' : 'no pointer'})`
  ).join('\n');
  const particleList = PARTICLE_OPTIONS.map(
    (o) => `- \`${o.value}\` — ${o.label} (moves **${o.direction}**)`
  ).join('\n');
  const blurModeList = BLUR_MODE_OPTIONS.map((o) => `\`${o.value}\` (${o.label})`).join(', ');

  const parts: string[] = [
    '# SlideReel Studio — AI Project Editing Guide (`.slidereel` JSON)',
    '',
    'You are helping edit or generate a **SlideReel Studio** project file (`.slidereel`, which is UTF-8 JSON). Follow this specification strictly so the resulting file opens cleanly in SlideReel Studio without broken media, missing tracks, or invalid values.',
    '',
    '## 1. How to Work With Image & Audio Files',
    '',
    '1. **Inspect attached media first** (images and audio):',
    '   - For **images**: note filename, MIME type (`image/png`, `image/jpeg`, `image/webp`, etc.), pixel `width` × `height`, orientation, visual subject, and where important subjects sit (so you can frame `scale`, `offsetX`, `offsetY`, and place speech bubble pointers accurately).',
    '   - For **audio**: note filename, MIME type (`audio/mpeg`, `audio/wav`, `audio/ogg`, etc.), exact `duration` in seconds, and natural pause/beat/scene-change timestamps so slides, bubbles, and effects align smoothly with the audio.',
    '2. **Editing an existing `.slidereel` file**:',
    '   - Match existing `videoClips` and `audioClips` to `assets` by `assetId === asset.id`.',
    '   - **CRITICAL — Preserve `dataUrl` verbatim**: Every item in `assets[]` holds a base64 `dataUrl` (`data:<mimeType>;base64,...`). When returning an edited `.slidereel` file, **never truncate `dataUrl` with `...`, never modify characters inside it, and never invent fake base64 data.** If your chat interface cannot output full base64 strings directly, output a clean edit plan or JSON patch for `project` only (or a Python/Node script to patch `project` while keeping `assets` untouched).',
    '3. **Creating a project from scratch**:',
    '   - If you have code execution tools, read each image/audio file from disk, measure image dimensions and audio duration, encode each file as a proper `data:<mimeType>;base64,...` string in `assets[]`, and write the full `.slidereel` JSON.',
    '   - If you do **not** have code tools, leave `dataUrl` as a clear placeholder (`<EMBED_BASE64_FOR_filename>`) and tell the user to run a script or import the media in SlideReel Studio first, then edit the timeline JSON.',
    '',
    '## 2. Top-Level `.slidereel` File Structure',
    '',
    '```json',
    '{',
    '  "version": 1,',
    '  "project": { ...ProjectState },',
    '  "assets": [ { ...StoredAssetMeta, "dataUrl": "data:...;base64,..." } ]',
    '}',
    '```',
    '',
    '- `version`: Must be the integer `1`.',
    '- `project`: Timeline tracks, slides, effect overlays, speech bubbles/SFX, audio clips, canvas settings.',
    '- `assets`: Embedded image and audio metadata + base64 `dataUrl`. Note: effect clips (`particle` / `blur`) do **not** have entries in `assets[]`.',
    '',
    '## 3. `project` Settings',
    '',
    '- `id`: string (unique project ID)',
    '- `name`: string (project title shown in the editor and default export name)',
    '- `aspectPreset`: one of:',
    aspectList,
    '- `backgroundColor`: 6-digit hex color string (e.g. `"#0B0E14"`)',
    '- `videoTracks`: array of `{ "id": string, "name": string, "hidden": boolean }`.',
    '  - **Layer order**: Index `0` renders **in front (top layer)**. The last index renders in the **back (background)**. Any clip whose `trackId` is omitted falls back to the last (bottom) track.',
    '- `audioTracks`: array of `{ "id": string, "name": string, "muted": boolean }`.',
    '- `bubbleTrackHidden`: boolean (`false` to show speech bubbles & Comic SFX).',
    '- `updatedAt`: Unix timestamp in milliseconds (e.g. `Date.now()`).',
    '',
    '## 4. Slides & Effect Clips (`project.videoClips[]`)',
    '',
    'Every slide image, particle weather effect, and layer blur lives inside `project.videoClips[]` and belongs to a track in `videoTracks[]` via `trackId`.',
    '',
    '### 4A. Image Slide Clip (`clipKind` omitted or `"image"`)',
    '',
    '- `id`: unique string (e.g. `"vclip-1"`)',
    '- `assetId`: must match an `assets[].id` where `type === "image"`',
    '- `trackId`: matches a `videoTracks[].id`',
    '- `startTime`: number `>= 0` (seconds)',
    '- `duration`: number `0.5..120` (seconds)',
    '- `scale`: number `0.25..10` (`1` = 100%, up to `10` = 1000% zoom)',
    '- `offsetX`, `offsetY`: number `-400..400` (% of frame width/height; `0` = centered)',
    '- `fitMode`: `"contain"` or `"cover"`',
    `- \`animationType\`: one of ${animationList}`,
    '- `animationIntensity`: number `0.1..1.0`',
    '- `fadeInDuration`, `fadeOutDuration`: number `0..duration/2` (seconds; `0` = none)',
    `- \`transitionInType\`, \`transitionOutType\`: one of ${transitionList}`,
    '- `transitionInFadeBlend`, `transitionOutFadeBlend`: boolean (optional fade blend on slide/wipe transitions)',
    '- `titleOverlay`: `{ enabled: boolean, title: string, subtitle: string, position: "top-center" | "center" | "bottom-left" | "bottom-center", fontSize: 32..96, textColor: hex, showScrim: boolean }`',
    '',
    '**Linked Same-Image Camera Chains (optional):**',
    '- Set the same `chainGroupId` string on 2+ adjacent clips on the **same `trackId`** referencing the **same `assetId`**, with gap `<= 0.15s`.',
    '- On subsequent clips in the chain, `reframeDuration` (`0.1..3.0`s, must be `< duration`) controls the smooth glide from the previous framing.',
    '- Transition In plays only on the first clip of the chain; Transition Out plays only on the final clip.',
    '',
    '### 4B. Particle Effect Clip (`clipKind: "particle"`)',
    '',
    'Transparent animated weather/atmosphere overlay placed on any existing Slides track. Always renders **above** image clips on the same track.',
    '',
    '- `id`: unique string (e.g. `"fx-rain-1"`)',
    '- `assetId`: `"__fx_<type>"` (e.g. `"__fx_rain"`, `"__fx_smoke-and-ash"`) — no entry in `assets[]`',
    '- `trackId`: matches a `videoTracks[].id`',
    '- `clipKind`: `"particle"`',
    '- `startTime`: number `>= 0`, `duration`: number `0.5..120`',
    '- `fadeInDuration`, `fadeOutDuration`: number `0..3` (smooth edge fade in/out)',
    '- `particleConfig`:',
    '  - `type`: one of:',
    particleList,
    '  - `density`: `10..100`',
    '  - `speed`: `0.2..3.0`',
    '  - `slantAngle`: `-55..55` degrees (`0` = straight, negative leans left, positive leans right)',
    '  - `breeze`: `0..100` (random horizontal drift, flutter, and turbulence)',
    '  - `size`: `0.4..2.5`',
    '  - `opacity`: `0.1..1.0`',
    '  - `colorTint`: optional hex string (`""` uses natural colors)',
    '  - `seed`: positive integer for deterministic particle positions',
    '- Keep standard dummy fields (`scale: 1, offsetX: 0, offsetY: 0, fitMode: "cover", animationType: "none", animationIntensity: 0.4, transitionInType: "fade", transitionOutType: "fade", titleOverlay: { enabled: false, ... }`) present.',
    '',
    '### 4C. Layer-Aware Blur Clip (`clipKind: "blur"`)',
    '',
    'Blurs everything rendered **underneath** it (images on lower tracks and images on the same track). Layers **above** it and all `bubbleClips` remain sharp.',
    '',
    '- `id`: unique string (e.g. `"fx-blur-1"`)',
    '- `assetId`: `"__fx_blur"` — no entry in `assets[]`',
    '- `trackId`: matches a `videoTracks[].id`',
    '- `clipKind`: `"blur"`',
    '- `startTime`: number `>= 0`, `duration`: number `0.5..120`',
    '- `fadeInDuration`, `fadeOutDuration`: number `0..3`',
    '- `blurConfig`:',
    `  - \`mode\`: one of ${blurModeList}`,
    '  - `strength`: `1..60` (blur radius in px relative to 1080p)',
    '  - `opacity`: `0.1..1.0`',
    '  - `focusSize`: `15..80` (% sharp zone for `vignette` / `band`)',
    '  - `tintColor`: optional hex color wash (e.g. `"#E0F2FE"` or `""`)',
    '  - `tintOpacity`: optional `0..0.65`',
    '',
    '## 5. Speech Bubbles & Comic SFX (`project.bubbleClips[]`)',
    '',
    'Renders on a dedicated overlay layer **above all Slides tracks and effects**.',
    '',
    'Allowed `style` values:',
    bubbleList,
    '',
    'Fields:',
    '- `id`: unique string (e.g. `"bubble-1"`)',
    '- `style`: one of the 6 values above',
    '- `startTime`: number `>= 0`, `duration`: number `>= 0.3`',
    '- `x`, `y`: center position in `%` of frame width/height (`0..100`)',
    '- `width`: `8..92` (% of frame width), `height`: `6..80` (% of frame height)',
    '- `cornerRadius`: px relative to 1080p (`0..80`, used by rounded boxes/narration)',
    '- `rotation`: `-45..45` degrees',
    '- `pointerAngle`: `0..360` degrees (`0`=right, `90`=down, `180`=left, `270`=up)',
    '- `pointerLength`: `%` of `min(frameW, frameH)` past bubble edge (typically `8..28`; `0` for `narration`/`sfx`)',
    '- `text`: string (supports line breaks)',
    '- `fontSize`: px relative to 1080p (typically `24..140`)',
    '- `fontWeight`: `"normal" | "bold"`, `fontStyle`: `"normal" | "italic"`',
    '- `textAlign`: `"left" | "center" | "right"`',
    '- `textColor`, `fillColor`, `borderColor`: hex strings',
    '- `fillOpacity`: `0..1`, `borderWidth`: `0..20`',
    '- `sfxShowBurst`, `sfxShowShadow`: optional booleans (Comic SFX `"sfx"` style only)',
    '- `animInType`, `animOutType`: `"none" | "fade" | "pop"`',
    '- `animInDuration`, `animOutDuration`: seconds (typically `0.15..0.6`)',
    '',
    '## 6. Audio Clips (`project.audioClips[]`)',
    '',
    '- `id`: unique string (e.g. `"aclip-1"`)',
    '- `assetId`: must match an `assets[].id` where `type === "audio"`',
    '- `trackId`: matches an `audioTracks[].id`',
    '- `startTime`: number `>= 0` (seconds)',
    '- `duration`: number `>= 0.5` (and `<= asset.duration - trimStart`)',
    '- `trimStart`: number `>= 0` (offset into source audio file in seconds)',
    '- `volume`: `0..1` (`0.85` is balanced default)',
    '- `fadeInDuration`, `fadeOutDuration`: seconds (`0..5`)',
    '- `muted`: boolean',
    '',
    '## 7. `assets[]` Metadata Schema',
    '',
    'Each embedded media item contains:',
    '- `id`: unique string',
    '- `name`: original filename (string)',
    '- `type`: `"image" | "audio"`',
    '- `mimeType`: e.g. `"image/png"`, `"image/jpeg"`, `"audio/mpeg"`',
    '- `size`: file size in bytes',
    '- `duration`: seconds (`0` for images, exact media duration for audio)',
    '- `width`, `height`: optional pixel dimensions (set for images)',
    '- `waveformPeaks`: optional `number[]` of `0..1` amplitude peaks (for audio display)',
    '- `dataUrl`: full `data:<mimeType>;base64,...` string',
    '',
    '## 8. Editing Rules & Validation Checklist',
    '',
    '- Output valid JSON only when generating or replacing the `.slidereel` file (no trailing commas, no comments).',
    '- Every `id` across `videoTracks`, `audioTracks`, `videoClips`, `bubbleClips`, `audioClips`, and `assets` must be unique.',
    '- Every image clip and audio clip must point to an existing `assetId` of the matching `type`.',
    '- Never attach `chainGroupId` to `particle` or `blur` clips.',
    '- Keep `startTime >= 0`, `duration > 0`, and audio `trimStart + duration <= asset.duration`.',
    '- Remember `videoTracks[0]` is **frontmost** and the last track is **backmost**; place Blur above the layers you want blurred and below layers that should stay sharp.',
    '- For rising **smoke**, **ash**, and **smoke-and-ash**, SlideReel automatically moves particles upward along `slantAngle`.',
    '- When pacing a slideshow to narration or music, set image slide transitions and durations so the final slide ends cleanly near the end of the main audio clip.',
    '',
    '## 9. Minimal Valid Starter Example',
    '',
    '```json',
    buildStarterExampleJson(),
    '```',
  ];

  if (options.includeProject) {
    parts.push('', buildCurrentProjectSection(options.project, options.assets));
  }

  return parts.join('\n').trimEnd() + '\n';
}

export function isProjectPopulated(project: ProjectState, assets: MediaAsset[]): boolean {
  return (
    assets.length > 0 ||
    project.videoClips.length > 0 ||
    (project.bubbleClips?.length ?? 0) > 0 ||
    project.audioClips.length > 0
  );
}
