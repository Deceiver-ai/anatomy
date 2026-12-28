import { arm } from './arm';
import { leg } from './leg';
import { nerves } from './nerves';
import { foot } from './foot';
import { lymph } from './lymph';
import type { Diagram } from './drawing';

const diagrams = { ...arm, ...leg, ...nerves, ...foot, ...lymph };
export type DiagramId = keyof typeof diagrams;
export const atlas: Record<DiagramId, Diagram> = diagrams;
