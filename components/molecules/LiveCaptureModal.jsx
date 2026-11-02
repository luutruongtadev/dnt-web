"use client";
import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { getAvatarUrl } from "../../utils/user";

// Chụp hình / quay phim trực tiếp trên Nền tảng, đóng dấu thông tin lên khung hình:
// (Avatar người đăng + tên hàng hóa nếu withIdentity) + thời gian + địa điểm.

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "null") || {};
  } catch {
    return {};
  }
};

const pad = (n) => String(n).padStart(2, "0");
const formatStamp = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

const buildFilename = (ext) => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.${ext}`;
};

const getGeoAddress = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.latitude}&lon=${coords.longitude}&accept-language=vi`,
            { headers: { Accept: "application/json" } }
          );
          const data = await res.json();
          resolve(data?.display_name || `${coords.latitude}, ${coords.longitude}`);
        } catch {
          resolve(`${coords.latitude}, ${coords.longitude}`);
        }
      },
      () => resolve(""),
      { timeout: 8000, enableHighAccuracy: true }
    );
  });

const loadAvatar = () =>
  new Promise((resolve) => {
    const url = getAvatarUrl(readUser().avt);
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

export default function LiveCaptureModal({ mode, name = "", withIdentity = true, onCapture, onClose }) {
  const [isRecording, setIsRecording] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const drawLoopRef = useRef(null);
  const overlayRef = useRef({ address: "", avatar: null });

  const stopStream = () => {
    cancelAnimationFrame(drawLoopRef.current);
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    let cancelled = false;
    getGeoAddress().then((address) => { overlayRef.current.address = address; });
    if (withIdentity) loadAvatar().then((avatar) => { overlayRef.current.avatar = avatar; });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: mode === "video" })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        mediaStreamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch((err) => console.error("Camera error:", err));
    return () => {
      cancelled = true;
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    stopStream();
    mediaRecorderRef.current = null;
    setIsRecording(false);
    onClose();
  };

  const drawFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return false;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    const { address, avatar } = overlayRef.current;
    const font = Math.max(14, Math.round(h / 28));
    const lines = [withIdentity && name ? name : null, formatStamp(new Date()), address || null].filter(Boolean);
    const bandH = lines.length * font * 1.3 + font;
    const avatarSize = withIdentity && avatar ? bandH - font * 0.6 : 0;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, h - bandH, w, bandH);
    if (avatarSize) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(font * 0.5 + avatarSize / 2, h - bandH / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, font * 0.5, h - bandH / 2 - avatarSize / 2, avatarSize, avatarSize);
      ctx.restore();
    }
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${font}px sans-serif`;
    ctx.textBaseline = "top";
    const textX = font * 0.5 + (avatarSize ? avatarSize + font * 0.5 : 0);
    lines.forEach((line, i) => ctx.fillText(line, textX, h - bandH + font * 0.5 + i * font * 1.3, w - textX - font * 0.5));
    return true;
  };

  const captureImage = () => {
    if (!drawFrame()) return;
    canvasRef.current.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], buildFilename("jpg"), { type: "image/jpeg" }));
      close();
    }, "image/jpeg", 0.95);
  };

  const startRecording = () => {
    if (!mediaStreamRef.current || !canvasRef.current) return;
    const loop = () => {
      drawFrame();
      drawLoopRef.current = requestAnimationFrame(loop);
    };
    loop();
    // Ghi lại khung hình đã đóng dấu + âm thanh gốc
    const stream = canvasRef.current.captureStream(30);
    mediaStreamRef.current.getAudioTracks().forEach((track) => stream.addTrack(track));
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      cancelAnimationFrame(drawLoopRef.current);
      const blob = new Blob(chunks, { type: "video/webm" });
      onCapture(new File([blob], buildFilename("webm"), { type: "video/webm" }));
      close();
    };
    mediaRecorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-2xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">{mode === "photo" ? "Chụp ảnh" : "Quay video"}</h2>
          <button type="button" onClick={close} className="text-gray-500 hover:text-gray-700 text-2xl leading-none">×</button>
        </div>
        <div className="relative bg-black rounded mb-4 overflow-hidden" style={{ aspectRatio: "4/3" }}>
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-xs p-2">
            {withIdentity && <div className="font-bold">{name || "(tên hàng hóa)"}</div>}
            <div>Thời gian, địa điểm sẽ được đóng dấu lên {mode === "photo" ? "ảnh" : "video"}</div>
          </div>
        </div>
        <canvas ref={canvasRef} className="hidden" />
        <div className="flex gap-2">
          {mode === "photo" ? (
            <button type="button" onClick={captureImage} className="flex-1 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 font-medium">Chụp ảnh</button>
          ) : !isRecording ? (
            <button type="button" onClick={startRecording} className="flex-1 bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 font-medium">Bắt đầu quay</button>
          ) : (
            <button type="button" onClick={stopRecording} className="flex-1 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 font-medium">Dừng quay</button>
          )}
          <button type="button" onClick={close} className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded hover:bg-gray-400 font-medium">Đóng</button>
        </div>
        {isRecording && (
          <div className="mt-3 flex items-center gap-2 text-red-500 text-sm">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            Đang quay phim...
          </div>
        )}
      </div>
    </div>
  );
}

LiveCaptureModal.propTypes = {
  mode: PropTypes.oneOf(["photo", "video"]).isRequired,
  name: PropTypes.string,
  withIdentity: PropTypes.bool,
  onCapture: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
