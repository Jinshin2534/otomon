// マイク入力。AnalyserNodeから毎フレーム波形を取り出す。

export async function createMic() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new AudioContext();
  await ctx.resume();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  return {
    sampleRate: ctx.sampleRate,
    getWaveform() {
      analyser.getFloatTimeDomainData(buf);
      return buf;
    },
    stop() {
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}
