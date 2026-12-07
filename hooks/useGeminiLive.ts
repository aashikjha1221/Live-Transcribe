import { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Speaker, TranscriptItem } from '../types';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';

// Constants for audio processing
const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;
const BUFFER_SIZE = 4096;

export const useGeminiLive = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolume] = useState(0);

  // Refs for audio handling to avoid re-renders
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const audioSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Transcription state refs
  const currentInputTranscriptionRef = useRef('');
  const currentOutputTranscriptionRef = useRef('');

  // Helper to append or update transcripts
  const updateTranscript = (speaker: Speaker, text: string, isPartial: boolean) => {
    setTranscripts((prev) => {
      const lastItem = prev[prev.length - 1];
      // If the last item is from the same speaker and is partial, update it
      if (lastItem && lastItem.speaker === speaker && lastItem.isPartial) {
        const newItems = [...prev];
        newItems[newItems.length - 1] = {
          ...lastItem,
          text: text, // For partials, we often get the accumulating text or chunks. 
                      // The API usually sends chunks for input, but let's handle accumulation carefully.
                      // Actually, for inputTranscription, it accumulates in our ref, so we pass the full ref value here.
          isPartial: isPartial,
        };
        return newItems;
      } else {
        // New item
        return [
          ...prev,
          {
            id: Date.now().toString() + Math.random().toString(),
            speaker,
            text,
            isPartial,
            timestamp: new Date(),
          },
        ];
      }
    });
  };

  const connect = useCallback(async () => {
    try {
      setError(null);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Initialize Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: INPUT_SAMPLE_RATE,
      });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });

      const outputNode = outputAudioContextRef.current.createGain();
      outputNode.connect(outputAudioContextRef.current.destination);

      // Get Microphone Stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Setup Input Processing
      const source = inputAudioContextRef.current.createMediaStreamSource(stream);
      sourceRef.current = source;

      // Analyser for visualizer
      const analyser = inputAudioContextRef.current.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(BUFFER_SIZE, 1, 1);
      processorRef.current = scriptProcessor;

      // Start Live Session
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: 'You are a helpful transcriber and assistant. If the user speaks to you, reply concisely. If they are just dictating, acknowledge briefly.',
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            console.log('Gemini Live Session Opened');
            setIsConnected(true);
            
            // Setup Audio Streaming
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              
              // Send to Gemini
              sessionPromise.then((session: any) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });

              // Update visualizer volume
              if (analyserRef.current) {
                const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
                analyserRef.current.getByteFrequencyData(dataArray);
                const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
                setVolume(avg);
              }
            };

            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle Transcription
            if (message.serverContent?.inputTranscription) {
               const text = message.serverContent.inputTranscription.text;
               currentInputTranscriptionRef.current += text;
               // We don't update state here continuously for every char to avoid too many renders, 
               // but Live API sends chunks. We can debounce or just update.
               // For smoothness, let's just update the "partial" state.
               updateTranscript(Speaker.USER, currentInputTranscriptionRef.current, true);
            }

            if (message.serverContent?.outputTranscription) {
                const text = message.serverContent.outputTranscription.text;
                currentOutputTranscriptionRef.current += text;
                updateTranscript(Speaker.MODEL, currentOutputTranscriptionRef.current, true);
            }

            // Handle Turn Complete (finalize transcripts)
            if (message.serverContent?.turnComplete) {
              if (currentInputTranscriptionRef.current) {
                updateTranscript(Speaker.USER, currentInputTranscriptionRef.current, false);
                currentInputTranscriptionRef.current = '';
              }
              if (currentOutputTranscriptionRef.current) {
                updateTranscript(Speaker.MODEL, currentOutputTranscriptionRef.current, false);
                currentOutputTranscriptionRef.current = '';
              }
            }

            // Handle Audio Output
            const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64Audio && outputAudioContextRef.current) {
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const audioBuffer = await decodeAudioData(
                decode(base64Audio),
                ctx,
                OUTPUT_SAMPLE_RATE,
                1
              );
              
              const source = ctx.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNode);
              
              source.addEventListener('ended', () => {
                audioSourcesRef.current.delete(source);
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              audioSourcesRef.current.add(source);
            }
          },
          onclose: () => {
            console.log('Session Closed');
            setIsConnected(false);
          },
          onerror: (err) => {
            console.error('Session Error', err);
            setError("Connection error occurred.");
            setIsConnected(false);
          }
        }
      });
      sessionPromiseRef.current = sessionPromise;

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to connect");
      setIsConnected(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then((session: any) => {
         session.close();
      });
      sessionPromiseRef.current = null;
    }

    if (processorRef.current) {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
        processorRef.current = null;
    }
    if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
    }
    if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
    }
    if (inputAudioContextRef.current) {
        inputAudioContextRef.current.close();
        inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
        outputAudioContextRef.current.close();
        outputAudioContextRef.current = null;
    }
    
    // Stop playing audio
    audioSourcesRef.current.forEach(source => source.stop());
    audioSourcesRef.current.clear();

    setIsConnected(false);
    setVolume(0);
    nextStartTimeRef.current = 0;
  }, []);

  const clearTranscripts = useCallback(() => {
    setTranscripts([]);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    transcripts,
    volume,
    error,
    connect,
    disconnect,
    clearTranscripts
  };
};