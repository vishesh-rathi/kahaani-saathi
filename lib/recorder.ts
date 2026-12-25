export const MAX_SECONDS = 28; // Sarvam accepts up to 30.

export interface Recording {
  stop(): void;
  cancel(): void;
  /** The finished clip, or null if it was cancelled. */
  result: Promise<Blob | null>;
}

/** Calls `stop` once the person has spoken and then gone quiet. Returns a clean-up function. */
function stopWhenQuiet(stream: MediaStream, stop: () => void): () => void {
  const context = new AudioContext();
  const meter = context.createAnalyser();
  meter.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(meter);
  context.resume().catch(() => {});
  const samples = new Float32Array(meter.fftSize);
  let floor = 0.01;
  let spokenFor = 0;
  let quietFor = 0;
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
    if (level > Math.max(0.015, floor * 2.5)) {
      spokenFor += 50;
      quietFor = 0;
    } else {
      floor = floor * 0.95 + level * 0.05; // Follows the noise of the room.
      quietFor += 50;
    }
    if (spokenFor >= 150 && quietFor >= 900) stop();
  }, 50);
  return () => {
    clearInterval(timer);
    context.close().catch(() => {});
  };
}

/** Starts the microphone. It is switched off as soon as the recording stops. */
export async function record({ seconds = MAX_SECONDS, untilQuiet = false } = {}): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64_000 } : undefined);
  const chunks: Blob[] = [];
  let cancelled = false;

  const result = new Promise<Blob | null>((resolve) => {
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      clearTimeout(timer);
      stopListening?.();
      stream.getTracks().forEach((track) => track.stop());
      resolve(cancelled ? null : new Blob(chunks, { type: recorder.mimeType }));
    };
  });
  const stop = () => recorder.state !== "inactive" && recorder.stop();
  const timer = setTimeout(stop, seconds * 1000);
  const stopListening = untilQuiet ? stopWhenQuiet(stream, stop) : undefined;
  recorder.start();
  return { stop, cancel: () => ((cancelled = true), stop()), result };
}
