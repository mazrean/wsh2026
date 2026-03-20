interface Options {
  extension: string;
  size?: number | undefined;
}

export async function convertMovie(file: File, _options: Options): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;

    const url = URL.createObjectURL(file);
    video.src = url;

    video.onloadedmetadata = () => {
      const size = Math.min(video.videoWidth, video.videoHeight);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d")!;

      const stream = canvas.captureStream(10);
      const recorder = new MediaRecorder(stream, {
        mimeType: "video/webm;codecs=vp8",
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        URL.revokeObjectURL(url);
        resolve(new Blob(chunks, { type: "video/webm" }));
      };

      recorder.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };

      video.currentTime = 0;
      video.onseeked = () => {
        recorder.start();
        video.play();

        const drawFrame = () => {
          if (video.currentTime >= 5 || video.ended) {
            recorder.stop();
            video.pause();
            return;
          }
          const sx = (video.videoWidth - size) / 2;
          const sy = (video.videoHeight - size) / 2;
          ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
          requestAnimationFrame(drawFrame);
        };
        drawFrame();
      };
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      // ブラウザが再生できない形式の場合、元ファイルをそのまま返す
      resolve(file);
    };
  });
}
