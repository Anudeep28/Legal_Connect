import { Transform, type TransformCallback } from "node:stream";

// The Egress request explicitly routes to BOTH channels: 48kHz stereo S16LE.
// Downmix and decimate by three as a bounded stream rather than holding a
// whole consultation's raw audio in RAM. Stored PCM is 16kHz/mono/S16LE.
export class SpeechPcmTransform extends Transform {
  private tail = Buffer.alloc(0);
  override _transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback) {
    const input = this.tail.length ? Buffer.concat([this.tail, chunk]) : chunk;
    const usable = input.length - input.length % 12;
    const out = Buffer.allocUnsafe(usable / 6);
    for (let at = 0, dest = 0; at < usable; at += 12, dest += 2) {
      let sum = 0;
      for (let sample = 0; sample < 6; sample++) sum += input.readInt16LE(at + sample * 2);
      out.writeInt16LE(Math.round(sum / 6), dest);
    }
    this.tail = Buffer.from(input.subarray(usable));
    callback(null, out);
  }
  override _flush(callback: TransformCallback) {
    // Incomplete final sample groups may be dropped (< 0.063ms).
    this.tail = Buffer.alloc(0);
    callback();
  }
}
export function pcmToWav(pcm: Buffer) {
  if (!pcm.length || pcm.length % 2 || pcm.length > 80 * 1024 * 1024) throw new Error("invalid_pcm");
  const header = Buffer.alloc(44);
  header.write("RIFF"); header.writeUInt32LE(pcm.length + 36, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(16000, 24); header.writeUInt32LE(32000, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
