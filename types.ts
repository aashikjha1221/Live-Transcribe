export enum Speaker {
  USER = 'USER',
  MODEL = 'MODEL',
}

export interface TranscriptItem {
  id: string;
  speaker: Speaker;
  text: string;
  isPartial: boolean;
  timestamp: Date;
}

export interface VisualizerData {
  volume: number;
}
