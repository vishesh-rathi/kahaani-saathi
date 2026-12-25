export const MAX_SECONDS = 28; // Sarvam accepts up to 30.

export interface Recording {
  stop(): void;
  cancel(): void;
  /** The finished clip, or null if it was cancelled. */
  result: Promise<Blob | null>;
}

/** Starts the microphone. It is switched off as soon as the recording stops. */
export async function record(): Promise<Recording> {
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
      stream.getTracks().forEach((track) => track.stop());
      resolve(cancelled ? null : new Blob(chunks, { type: recorder.mimeType }));
    };
  });
  const stop = () => recorder.state !== "inactive" && recorder.stop();
  const timer = setTimeout(stop, MAX_SECONDS * 1000);
  recorder.start();
  return { stop, cancel: () => ((cancelled = true), stop()), result };
}
