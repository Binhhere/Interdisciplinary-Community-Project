import { PNG_TEMPLATES_DATA } from './pngTemplatesData';

/**
 * iLD Coffee Vietnam - Real PNG Card Templates for Fabric.js
 * Strictly compliant with AGENTS.md (no hardcoded synthetic templates).
 */

export interface CardContext {
  recipient?: string;
  department?: string;
  message?: string;
  kind?: string;
}

const DEFAULT_KIND_MAP: Record<string, string> = {
  thanks: 'TY_3_1',
  birthday: 'HP_3_1',
};

export function getIldTemplateJson(context: CardContext = {}) {
  const rawKind = context.kind || 'thanks';
  const resolvedKind = PNG_TEMPLATES_DATA[rawKind]
    ? rawKind
    : DEFAULT_KIND_MAP[rawKind] || 'TY_3_1';
  const data = PNG_TEMPLATES_DATA[resolvedKind] || PNG_TEMPLATES_DATA['TY_3_1'];
  const isBurgundy = resolvedKind.includes('TY_2');

  return {
    version: '5.3.0',
    objects: [
      {
        type: 'rect',
        version: '5.3.0',
        left: 0,
        top: 0,
        width: data.width,
        height: data.height,
        fill: isBurgundy ? '#3A0C16' : '#FFFFFF',
        id: 'workspace',
        selectable: false,
        hasControls: false,
        evented: false,
        lockMovementX: true,
        lockMovementY: true,
      },
      {
        type: 'image',
        version: '5.3.0',
        left: 0,
        top: 0,
        width: data.width * 1.5,
        height: data.height * 1.5,
        scaleX: 1 / 1.5,
        scaleY: 1 / 1.5,
        src: data.b64,
        id: 'bg-template-image',
        selectable: false,
        hasControls: false,
        evented: false,
        lockMovementX: true,
        lockMovementY: true,
      },
    ],
  };
}
