import {
  AlertCircle,
  Barcode,
  Camera,
  CheckCircle2,
  CircleOff,
  ExternalLink,
  ImageOff,
  KeyRound,
  Loader2,
  Pause,
  RefreshCw,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

const API_ENDPOINT = "https://v1.apizero.cn/api/barcode-lookup";
const DOCS_URL = "https://apizero.cn/aidocs/barcode-lookup";
const KEY_STORAGE = "apizero_barcode_demo_key";
const SAMPLE_BARCODE = "6921168509256";
const BARCODE_PATTERN = /^\d{8,14}$/;

type ProductData = {
  barcode: string;
  found: boolean;
  name?: string | null;
  brand?: string | null;
  manufacturer?: string | null;
  spec?: string | null;
  price?: number | string | null;
  category?: string | null;
  description?: string | null;
  image?: string | null;
};

type ApiResponse = {
  code: number;
  msg?: string;
  message?: string;
  data?: ProductData;
  request_id?: string;
};

type LookupResult = {
  data: ProductData;
  requestId: string;
};

type LookupStatus = "idle" | "loading" | "success" | "not-found" | "error";
type CameraStatus = "idle" | "starting" | "scanning" | "paused" | "error";

type Notice = {
  tone: "info" | "success" | "warning" | "error";
  title: string;
  message: string;
};

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastScanRef = useRef<{ value: string; time: number }>({ value: "", time: 0 });

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [lookupStatus, setLookupStatus] = useState<LookupStatus>("idle");
  const [manualBarcode, setManualBarcode] = useState(SAMPLE_BARCODE);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(KEY_STORAGE) ?? "");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [notice, setNotice] = useState<Notice>({
    tone: "info",
    title: "准备就绪",
    message: "点击开启摄像头，或直接输入商品条码进行查询。",
  });
  const [imageFailed, setImageFailed] = useState(false);

  const cameraLabel = useMemo(() => {
    if (cameraStatus === "starting") return "正在请求摄像头";
    if (cameraStatus === "scanning") return "正在扫描";
    if (cameraStatus === "paused") return "扫描已暂停";
    if (cameraStatus === "error") return "摄像头不可用";
    return "摄像头未开启";
  }, [cameraStatus]);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  useEffect(() => {
    setImageFailed(false);
  }, [result?.data.image]);

  function saveApiKey(value: string) {
    setApiKey(value);
    if (value.trim()) {
      localStorage.setItem(KEY_STORAGE, value.trim());
    } else {
      localStorage.removeItem(KEY_STORAGE);
    }
  }

  function clearApiKey() {
    saveApiKey("");
    setNotice({
      tone: "success",
      title: "Key 已清除",
      message: "后续请求会继续使用匿名免费额度。",
    });
  }

  function stopScanner(nextStatus: CameraStatus = "paused") {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setCameraStatus(nextStatus);
  }

  async function startScanner() {
    if (!videoRef.current) return;
    if (!window.isSecureContext) {
      setCameraStatus("error");
      setNotice({
        tone: "error",
        title: "需要安全上下文",
        message: "摄像头只能在 HTTPS、localhost 或 127.0.0.1 下使用。",
      });
      return;
    }

    try {
      stopScanner("starting");
      setCameraStatus("starting");
      setNotice({
        tone: "info",
        title: "正在打开摄像头",
        message: "浏览器会请求摄像头权限，视频只在本地用于识别条码。",
      });

      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const reader = new BrowserMultiFormatReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (scanResult) => {
          const text = scanResult?.getText()?.trim();
          if (!text) return;

          const now = Date.now();
          if (lastScanRef.current.value === text && now - lastScanRef.current.time < 1200) {
            return;
          }
          lastScanRef.current = { value: text, time: now };

          stopScanner("paused");
          setManualBarcode(text);
          void lookupBarcode(text, "scan");
        },
      );

      controlsRef.current = controls;
      setCameraStatus("scanning");
      setNotice({
        tone: "success",
        title: "摄像头已开启",
        message: "把商品条码放进取景框，识别后会自动查询商品信息。",
      });
    } catch (error) {
      setCameraStatus("error");
      setNotice({
        tone: "error",
        title: "摄像头启动失败",
        message:
          error instanceof Error
            ? error.message
            : "请确认浏览器权限、摄像头占用情况，或改用手动输入。",
      });
    }
  }

  async function lookupBarcode(rawBarcode: string, source: "manual" | "scan" = "manual") {
    const barcode = rawBarcode.trim();
    if (!BARCODE_PATTERN.test(barcode)) {
      setLookupStatus("error");
      setNotice({
        tone: "error",
        title: "条码格式不正确",
        message: "请输入 8-14 位纯数字条码，例如 6921168509256。",
      });
      return;
    }

    setLookupStatus("loading");
    setNotice({
      tone: "info",
      title: source === "scan" ? "扫码成功，正在查询" : "正在查询商品",
      message: `已提交条码 ${barcode}，等待 ApiZero 返回商品信息。`,
    });

    try {
      const headers: HeadersInit = {
        Accept: "application/json",
      };
      if (apiKey.trim()) {
        headers.Authorization = apiKey.trim();
      }

      const response = await fetch(`${API_ENDPOINT}?barcode=${encodeURIComponent(barcode)}`, {
        method: "GET",
        headers,
      });

      const payload = (await response.json().catch(() => ({}))) as ApiResponse;

      if (response.status === 429) {
        throw new Error("请求太快或匿名额度触发限制。请稍后重试，或填写 ApiZero API Key。");
      }
      if (!response.ok || payload.code !== 0 || !payload.data) {
        throw new Error(payload.msg || payload.message || `接口返回异常：HTTP ${response.status}`);
      }

      const nextResult = {
        data: payload.data,
        requestId: payload.request_id || "-",
      };
      setResult(nextResult);

      if (payload.data.found) {
        setLookupStatus("success");
        setNotice({
          tone: "success",
          title: "查询成功",
          message: payload.data.name || "已返回商品信息。",
        });
      } else {
        setLookupStatus("not-found");
        setNotice({
          tone: "warning",
          title: "商品暂未收录",
          message: "免费版未找到该条码，可尝试 PRO 接口、换一个条码，或手动补录商品资料。",
        });
      }
    } catch (error) {
      setLookupStatus("error");
      setNotice({
        tone: "error",
        title: "查询失败",
        message: error instanceof Error ? error.message : "网络或接口异常，请稍后重试。",
      });
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void lookupBarcode(manualBarcode, "manual");
  }

  const hasProduct = result?.data && result.data.found;
  const imageUrl = hasProduct ? result.data.image : "";

  return (
    <main className="app-shell">
      <section className="hero-bar" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">
            <Barcode size={16} aria-hidden="true" />
            ApiZero Barcode Scanner
          </p>
          <h1 id="page-title">浏览器扫码，立刻补全商品资料</h1>
          <p className="hero-copy">
            摄像头在本地识别 EAN/UPC 条码，接口返回商品名、品牌、规格、厂商和图片，适合库存录入、电商资料补全和扫码小工具。
          </p>
        </div>
        <div className="trust-strip" aria-label="接口与额度说明">
          <span>
            <ShieldCheck size={16} aria-hidden="true" />
            匿名可试用
          </span>
          <span>
            <Sparkles size={16} aria-hidden="true" />
            图片跨域友好
          </span>
          <a href={DOCS_URL} target="_blank" rel="noreferrer">
            API 文档
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className="tool-grid" aria-label="商品条码扫码查询工具">
        <div className="scanner-panel">
          <div className="panel-head">
            <div>
              <p className="section-label">扫码区</p>
              <h2>摄像头识别商品条码</h2>
            </div>
            <span className={`status-pill status-${cameraStatus}`}>{cameraLabel}</span>
          </div>

          <div className="camera-frame">
            <video ref={videoRef} muted playsInline aria-label="扫码摄像头取景画面" />
            <div className="scanner-overlay" aria-hidden="true">
              <span className="corner corner-tl" />
              <span className="corner corner-tr" />
              <span className="corner corner-bl" />
              <span className="corner corner-br" />
              <span className="scan-beam" />
              <span className="scan-caption">
                <ScanLine size={16} />
                对准 EAN / UPC 条码
              </span>
            </div>
          </div>

          <div className="action-row">
            <button
              className="primary-button"
              type="button"
              onClick={startScanner}
              disabled={cameraStatus === "starting" || cameraStatus === "scanning"}
              aria-label="开启摄像头扫码"
            >
              {cameraStatus === "starting" ? <Loader2 className="spin" size={18} /> : <Camera size={18} />}
              开启摄像头
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => stopScanner("paused")}
              disabled={cameraStatus !== "scanning" && cameraStatus !== "starting"}
              aria-label="暂停扫码"
            >
              <Pause size={18} />
              暂停扫描
            </button>
            <button
              className="icon-button"
              type="button"
              onClick={() => void startScanner()}
              aria-label="重新扫描"
              title="重新扫描"
            >
              <RefreshCw size={18} />
            </button>
          </div>

          <form className="manual-form" onSubmit={handleManualSubmit}>
            <label htmlFor="barcode">手动输入条码</label>
            <div className="input-row">
              <input
                id="barcode"
                inputMode="numeric"
                pattern="[0-9]{8,14}"
                value={manualBarcode}
                onChange={(event) => setManualBarcode(event.target.value)}
                placeholder="6921168509256"
              />
              <button className="primary-button compact" type="submit" disabled={lookupStatus === "loading"}>
                {lookupStatus === "loading" ? <Loader2 className="spin" size={18} /> : <Search size={18} />}
                查询
              </button>
            </div>
            <p className="field-help">支持 8-14 位纯数字商品条码，示例条码已预填，桌面浏览器可直接查询。</p>
          </form>
        </div>

        <aside className="result-panel" aria-live="polite">
          <div className={`notice notice-${notice.tone}`}>
            {notice.tone === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <div>
              <strong>{notice.title}</strong>
              <p>{notice.message}</p>
            </div>
          </div>

          <div className="product-card">
            {lookupStatus === "loading" ? (
              <div className="empty-state">
                <Loader2 className="spin" size={32} />
                <h2>正在查询商品信息</h2>
                <p>ApiZero 正在根据条码返回商品名称、品牌、规格和图片。</p>
              </div>
            ) : hasProduct ? (
              <>
                <div className="product-image">
                  {imageUrl && !imageFailed ? (
                    <img
                      src={imageUrl}
                      alt={`${result.data.name || "商品"} 图片`}
                      onError={() => setImageFailed(true)}
                    />
                  ) : (
                    <div className="image-placeholder">
                      <ImageOff size={32} />
                      <span>暂无图片</span>
                    </div>
                  )}
                </div>
                <div className="product-main">
                  <p className="section-label">查询结果</p>
                  <h2>{result.data.name || "未命名商品"}</h2>
                  <div className="meta-grid">
                    <ProductField label="品牌" value={result.data.brand} />
                    <ProductField label="规格" value={result.data.spec} />
                    <ProductField label="厂商" value={result.data.manufacturer} />
                    <ProductField label="参考价" value={formatPrice(result.data.price)} />
                  </div>
                </div>
              </>
            ) : lookupStatus === "not-found" ? (
              <div className="empty-state warning-state">
                <CircleOff size={32} />
                <h2>免费版暂未收录</h2>
                <p>可以尝试商品条码查询 PRO、换一个常见商品条码，或在业务系统里走人工补录流程。</p>
              </div>
            ) : (
              <div className="empty-state">
                <Barcode size={34} />
                <h2>等待扫码或输入条码</h2>
                <p>先用示例条码跑通，再换成自己的商品条码。第一次成功响应，就是最好的信任入口。</p>
              </div>
            )}
          </div>

          <div className="api-card">
            <div className="panel-head slim">
              <div>
                <p className="section-label">调用信息</p>
                <h2>ApiZero Barcode Lookup</h2>
              </div>
            </div>
            <code>{API_ENDPOINT}</code>
            <dl className="call-grid">
              <div>
                <dt>Request ID</dt>
                <dd>{result?.requestId || "-"}</dd>
              </div>
              <div>
                <dt>免费额度</dt>
                <dd>登录 200 次/天 · 匿名 20 次/天</dd>
              </div>
            </dl>
            <label className="key-field" htmlFor="api-key">
              <span>
                <KeyRound size={16} />
                可选 API Key
              </span>
              <div className="input-row key-row">
                <input
                  id="api-key"
                  type="password"
                  value={apiKey}
                  onChange={(event) => saveApiKey(event.target.value)}
                  placeholder="匿名额度不够时填写"
                  autoComplete="off"
                />
                <button className="icon-button" type="button" onClick={clearApiKey} aria-label="清除 API Key">
                  <Trash2 size={18} />
                </button>
              </div>
            </label>
          </div>
        </aside>
      </section>
    </main>
  );
}

function ProductField({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || "-"}</dd>
    </div>
  );
}

function formatPrice(value?: number | string | null) {
  if (value === null || value === undefined || value === "") return "";
  const numberValue = Number(value);
  if (Number.isFinite(numberValue)) return `¥${numberValue.toFixed(2)}`;
  return String(value);
}
