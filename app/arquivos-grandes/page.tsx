"use client";

import { useRef, useState } from "react";

type Segmento = { start: number; end: number; text: string };
type Resultado = { text: string; language?: string; duration?: number; segments?: Segmento[] };

const LIMITE = 25 * 1024 * 1024;

// O conversor (ffmpeg.wasm) é carregado só quando esta página é usada, direto do CDN.
let ffmpegPronto: Promise<any> | null = null;

async function carregarFfmpeg(): Promise<any> {
  if (!ffmpegPronto) {
    ffmpegPronto = (async () => {
      const { FFmpeg } = await import("@ffmpeg/ffmpeg");
      const { toBlobURL } = await import("@ffmpeg/util");
      const base = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd";
      const ff = new FFmpeg();
      await ff.load({
        coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
      });
      return ff;
    })();
  }
  return ffmpegPronto;
}

// Extrai só o áudio em MP3 mono de 16 kHz a 32 kbps (cerca de 0,24 MB por minuto de voz).
async function paraMp3(arquivo: File): Promise<File> {
  const { fetchFile } = await import("@ffmpeg/util");
  const ff = await carregarFfmpeg();
  const ext = (arquivo.name.split(".").pop() || "bin").toLowerCase();
  const entrada = "entrada." + ext;
  const saida = "saida.mp3";
  await ff.writeFile(entrada, await fetchFile(arquivo));
  try {
    const code = await ff.exec([
      "-i", entrada, "-vn", "-map", "0:a:0", "-ac", "1", "-ar", "16000",
      "-b:a", "32k", "-codec:a", "libmp3lame", saida,
    ]);
    if (code !== 0) throw new Error("Não encontrei áudio neste arquivo.");
    const dados = await ff.readFile(saida);
    return new File([dados as any], arquivo.name.replace(/\.[^.]+$/, "") + ".mp3", { type: "audio/mpeg" });
  } finally {
    await ff.deleteFile(entrada).catch(() => {});
    await ff.deleteFile(saida).catch(() => {});
  }
}

function stamp(v: number) {
  const h = Math.floor(v / 3600);
  const m = Math.floor((v % 3600) / 60);
  const s = Math.floor(v % 60);
  const ms = Math.round((v - Math.floor(v)) * 1000);
  return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":") + "," + String(ms).padStart(3, "0");
}

export default function ArquivosGrandes() {
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<Resultado | null>(null);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("auto");
  const [context, setContext] = useState("");

  async function run() {
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setStatus("Convertendo para MP3 leve...");
      const mp3 = await paraMp3(file);
      setStatus("Enviando " + (mp3.size / 1048576).toFixed(1) + " MB...");
      if (mp3.size > LIMITE) {
        throw new Error(
          "Mesmo em MP3 o áudio ficou com " + (mp3.size / 1048576).toFixed(1) +
            " MB, acima de 25 MB. Divida o arquivo em partes menores."
        );
      }
      const { upload } = await import("@vercel/blob/client");
      const blob = await upload(mp3.name, mp3, {
        access: "public",
        handleUploadUrl: "/api/upload",
        contentType: "audio/mpeg",
      });
      setStatus("Transcrevendo...");
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: blob.url,
          language: language === "auto" ? undefined : language,
          context,
        }),
      });
      const raw = await res.text();
      let data: any;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          res.status === 504
            ? "A transcrição passou do tempo limite do servidor. Tente de novo; se repetir, divida o áudio em partes menores."
            : "O servidor respondeu com erro " + res.status + ". Tente de novo em instantes."
        );
      }
      if (!res.ok) throw new Error(data.error || "Erro de transcrição");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro inesperado");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  function exp(k: string) {
    if (!result) return;
    const body =
      k === "json"
        ? JSON.stringify(result, null, 2)
        : k === "srt"
        ? (result.segments || [])
            .map((s, i) => String(i + 1) + "\n" + stamp(s.start) + " --> " + stamp(s.end) + "\n" + s.text + "\n")
            .join("\n")
        : result.text;
    const a = document.createElement("a");
    const u = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
    a.href = u;
    a.download = "audiobridge." + k;
    a.click();
    URL.revokeObjectURL(u);
  }

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/">
          <img className="mark" src="/cadena-simbolo.svg" alt="Cadena" /> AudioBridge
        </a>
        <span className="tag">TRANSCRIPTION API <b>●</b></span>
        <a href="/">Início</a>
        <a href="/docs">Documentação ↗</a>
      </nav>

      <section className="hero">
        <div className="eyebrow">ARQUIVOS MAIORES DE 25 MB</div>
        <h1>
          Arquivos grandes.
          <br />
          <em>Em texto.</em>
        </h1>
        <p className="lead">
          Vídeos e gravações acima de 25 MB são convertidos para MP3 leve no próprio navegador, sem subir o vídeo inteiro, e depois transcritos.
        </p>
      </section>

      <section className="panel">
        <div className="panelhead">
          <div>
            <div className="step">01 / ENTRADA</div>
            <h2>Enviar arquivo grande</h2>
          </div>
          <span className="step">MP4 · MOV · MKV · MP3 · M4A · WAV</span>
        </div>

        <input
          ref={ref}
          hidden
          type="file"
          accept="audio/*,video/*"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <button
          className="drop"
          onClick={() => ref.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
          }}
        >
          <span className="up">↑</span>
          <strong>{file ? file.name : "Arraste o arquivo ou clique para selecionar"}</strong>
          <small>
            {file
              ? (file.size / 1048576).toFixed(2) + " MB · será convertido para MP3 antes do envio"
              : "Qualquer tamanho · o áudio é extraído e convertido no navegador"}
          </small>
        </button>

        <div className="options">
          <label>
            IDIOMA
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="auto">Detectar automaticamente</option>
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
              <option value="ja">Japonês</option>
              <option value="fr">Francês</option>
            </select>
          </label>
          <label>
            CONTEXTO / VOCABULÁRIO
            <input
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Nomes, termos técnicos, empresa..."
            />
          </label>
        </div>

        <button className="primary" disabled={!file || busy} onClick={run}>
          {busy ? status || "Processando..." : "Converter e transcrever ↗"}
        </button>

        {error && <div className="error">{error}</div>}

        {result && (
          <div className="result">
            <div className="panelhead">
              <div>
                <div className="step">02 / RESULTADO</div>
                <h2>Transcrição concluída</h2>
              </div>
              <div className="actions">
                <button onClick={() => exp("txt")}>TXT</button>
                <button onClick={() => exp("json")}>JSON</button>
                {result.segments?.length ? <button onClick={() => exp("srt")}>SRT</button> : null}
              </div>
            </div>
            <div className="transcript">{result.text}</div>
            <p className="step">
              {result.language || "Idioma detectado"}
              {result.duration ? " · " + Math.round(result.duration) + " segundos" : ""}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
