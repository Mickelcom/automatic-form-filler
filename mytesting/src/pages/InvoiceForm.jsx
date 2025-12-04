import React, { useState, useRef, useEffect } from "react";
import axios from "axios";

const EMPTY_FORM = {
  invoiceNumber: "",
  invoiceDate: "",
  dueDate: "",
  customerName: "",
  customerEmail: "",
  customerAddress: "",
  subtotal: "",
  tax: "",
  total: "",
};

export default function InvoiceForm() {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Upload input
  const uploadInputRef = useRef(null);

  // Fallback "camera capture")
  const cameraCaptureInputRef = useRef(null);

  // LIVE CAMERA refs + state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    const video = videoRef.current;
    const stream = video?.srcObject;
    if (stream && typeof stream.getTracks === "function") {
      stream.getTracks().forEach((t) => t.stop());
    }
    if (video) {
      video.srcObject = null;
    }
    setCameraActive(false);
    setCameraReady(false);
  }

  async function startCamera() {
    // If browser doesn't support getUserMedia → fallback to capture input
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (cameraCaptureInputRef.current) {
        cameraCaptureInputRef.current.click();
        setError("");
        setMessage("Using camera capture (no live preview on this browser).");
      } else {
        setError("Camera not supported in this browser/device.");
      }
      return;
    }

    try {
      setCameraReady(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } }, // prefer rear camera
      });

      const video = videoRef.current;
      if (!video) return;

      video.srcObject = stream;
      video.onloadedmetadata = () => {
        video.play();
        setCameraReady(true);
        setMessage("Camera ready. Invoice make in frame and capture.");
      };

      setCameraActive(true);
      setError("");
    } catch (err) {
      console.error(err);
      setError("Camera permission denied or not available.");
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (!video.videoWidth || !video.videoHeight) {
      // silently ignore if still loading
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Failed to capture image.");
          return;
        }
        const capturedFile = new File([blob], "invoice_camera.jpg", {
          type: "image/jpeg",
        });
        setFile(capturedFile);
        setMessage("Image captured from camera.");
        setError("");
        stopCamera();
      },
      "image/jpeg",
      0.95
    );
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setMessage("");
    setError("");
  }

  async function handleAutoFill() {
    if (!file) {
      setError("first invoice upload/capture.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const data = new FormData();
      data.append("invoice", file);

      const res = await axios.post("/api/invoices/parse", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setFormData((prev) => ({
        ...prev,
        ...res.data,
      }));

      setMessage("Form auto-filled. please verify manullay.");
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message ||
        "Auto-fill failed. OCR/parse logic check."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await axios.post("/api/invoices", formData);
      setMessage("Invoice saved.");
    } catch (err) {
      console.error(err);
      setError(
        err.response?.data?.message || "Invoice save error!!."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setFormData(EMPTY_FORM);
    setFile(null);
    setError("");
    setMessage("");
    stopCamera();
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-lg p-6 md:p-8">
        {/* Header + upload / camera controls */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Invoice Capture
            </h1>
            <p className="text-sm text-slate-500">
              Upload invoice image/PDF or scan from Camera.
            </p>
          </div>

          <div className="flex flex-col md:items-end gap-2">
            {/* Hidden upload input */}
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Hidden camera-capture fallback (opens camera directly) */}
            <input
              ref={cameraCaptureInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Buttons */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="px-4 py-2 text-xs md:text-sm font-medium rounded-full border border-slate-300 bg-white hover:bg-slate-50"
              >
                Upload File
              </button>

              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2 text-xs md:text-sm font-medium rounded-full border border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
                >
                  Use Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 text-xs md:text-sm font-medium rounded-full border border-red-500 text-red-600 bg-red-50 hover:bg-red-100"
                >
                  Stop Camera
                </button>
              )}
            </div>

            {/* Live camera preview (only if getUserMedia supported) */}
            {cameraActive && (
              <div className="mt-2 flex flex-col items-center gap-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-64 h-64 rounded-lg border object-cover bg-black"
                />
                <button
                  type="button"
                  onClick={capturePhoto}
                  disabled={!cameraReady}
                  className={`px-4 py-2 text-sm font-medium rounded-full text-white ${cameraReady
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-slate-400 cursor-not-allowed"
                    }`}
                >
                  {cameraReady ? "Capture Photo" : "Camera loading..."}
                </button>
              </div>
            )}

            {/* Hidden canvas for capture */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Selected file name */}
            {file && (
              <span className="text-[11px] text-slate-500 truncate max-w-xs">
                Selected: {file.name}
              </span>
            )}

            <button
              type="button"
              onClick={handleAutoFill}
              disabled={loading || !file}
              className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-full border border-slate-900 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? "Reading..." : "Auto-fill from image"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
            {message}
          </div>
        )}

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Top section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Invoice Number
              </label>
              <input
                type="text"
                name="invoiceNumber"
                value={formData.invoiceNumber}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Invoice Date
              </label>
              <input
                type="date"
                name="invoiceDate"
                value={formData.invoiceDate}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Due Date
              </label>
              <input
                type="date"
                name="dueDate"
                value={formData.dueDate}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>
          </div>

          {/* Customer details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Customer Name
              </label>
              <input
                type="text"
                name="customerName"
                value={formData.customerName}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Customer Email
              </label>
              <input
                type="email"
                name="customerEmail"
                value={formData.customerEmail}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Customer Address
            </label>
            <textarea
              name="customerAddress"
              rows={2}
              value={formData.customerAddress}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
            />
          </div>

          {/* Amounts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Subtotal
              </label>
              <input
                type="number"
                step="0.01"
                name="subtotal"
                value={formData.subtotal}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Tax
              </label>
              <input
                type="number"
                step="0.01"
                name="tax"
                value={formData.tax}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Total
              </label>
              <input
                type="number"
                step="0.01"
                name="total"
                value={formData.total}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/80"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-sm rounded-full border border-slate-300"
            >
              Reset
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium rounded-full bg-slate-900 text-white disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? "Saving..." : "Save Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
