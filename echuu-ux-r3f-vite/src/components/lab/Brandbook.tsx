import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Smartphone,
  Tablet,
  Monitor,
  Copy,
  Sparkles,
  BookOpen,
  Cpu,
  Sliders,
  Volume2,
  VolumeX,
  Heart,
  Send,
  Terminal,
  Check,
  ArrowRight,
  RefreshCw,
  Layers,
  CircleHelp
} from 'lucide-react';
import { publicUrl } from '../../lib/publicUrl';

// Types
type TabId = 'signal' | 'narrative' | 'visuals' | 'interface';
type DeviceMode = 'desktop' | 'tablet' | 'mobile';

// Interactive Color Chip Component
function ColorChip({ name, hex, hsl, desc }: { name: string; hex: string; hsl: string; desc: string }) {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(hex);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group bg-[#11171f]/80 backdrop-blur-md border border-[#1f2a36] rounded-xl overflow-hidden p-4 flex flex-col justify-between transition-all duration-300 hover:border-[#8bffea]/40 hover:-translate-y-1 shadow-lg hover:shadow-[#8bffea]/5">
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs uppercase font-mono tracking-wider text-[#7c8a9b]">{name}</span>
        <button
          onClick={copyToClipboard}
          className="text-[#7c8a9b] hover:text-[#8bffea] transition-colors p-1.5 rounded-lg hover:bg-[#161d27]"
          title="Copy HEX"
        >
          {copied ? <Check size={14} className="text-[#8bffea]" /> : <Copy size={14} />}
        </button>
      </div>

      <div className="h-20 rounded-lg mb-4 relative overflow-hidden flex items-end p-2 border border-[#1f2a36]" style={{ backgroundColor: hex }}>
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
        <span className="text-xs font-mono font-bold text-white relative z-10 select-all">{hex}</span>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-xs text-[#e7eef5] font-semibold">{desc}</span>
        <span className="text-[10px] text-[#7c8a9b] font-mono">{hsl}</span>
      </div>
    </div>
  );
}

// Optimized Lissajous Curve Generator Component
function LissajousGenerator({
  isInteractive = true,
  className = '',
  externalA,
  externalB,
  externalSpeed,
  soundReactive = false,
  microphoneActive = false,
}: {
  isInteractive?: boolean;
  className?: string;
  externalA?: number;
  externalB?: number;
  externalSpeed?: number;
  soundReactive?: boolean;
  microphoneActive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Custom Hook Sliders State
  const [a, setA] = useState(externalA ?? 3);
  const [b, setB] = useState(externalB ?? 4);
  const [speed, setSpeed] = useState(externalSpeed ?? 1.5);
  const [phi, setPhi] = useState(0);
  const [resolution, setResolution] = useState(400);
  const [colorMode, setColorMode] = useState<'neon' | 'moss' | 'sky' | 'silver'>('neon');
  const [trailCount, setTrailCount] = useState(3);
  const [glowIntensity, setGlowIntensity] = useState(12);
  const [chromaticAberration, setChromaticAberration] = useState(true);
  const [autoMorph, setAutoMorph] = useState(true);
  const [particleActive, setParticleActive] = useState(true);

  // Audio Context Ref for Real Live Mic
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  // Smooth Interpolation Values (lerping to avoid snapping)
  const currentARef = useRef(a);
  const currentBRef = useRef(b);
  const currentPhiRef = useRef(0);
  const particleTimeRef = useRef(0);

  // Sync inputs
  useEffect(() => {
    if (externalA !== undefined) setA(externalA);
  }, [externalA]);
  useEffect(() => {
    if (externalB !== undefined) setB(externalB);
  }, [externalB]);
  useEffect(() => {
    if (externalSpeed !== undefined) setSpeed(externalSpeed);
  }, [externalSpeed]);

  // Handle Audio Context Microphone Input
  useEffect(() => {
    if (microphoneActive && soundReactive) {
      const initAudio = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioCtx = new AudioContextClass();
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          const source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);
          
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          
          audioContextRef.current = audioCtx;
          analyserRef.current = analyser;
          dataArrayRef.current = dataArray;
          sourceRef.current = source;
        } catch (err) {
          console.warn('Microphone permission denied, using simulated synth instead.', err);
        }
      };
      initAudio();
    } else {
      // Cleanup Audio
      if (sourceRef.current) {
        sourceRef.current.disconnect();
        sourceRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      analyserRef.current = null;
      dataArrayRef.current = null;
    }

    return () => {
      if (sourceRef.current) sourceRef.current.disconnect();
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, [microphoneActive, soundReactive]);

  // Main Canvas Render Animation Loop (Highly Optimized)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let animationFrameId: number;
    let localPhi = phi;

    // Resizing with high DPI support
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Color mapper
    const getColors = (mode: typeof colorMode, index: number, total: number) => {
      const opacity = 1 - (index / total) * 0.45;
      switch (mode) {
        case 'neon': // Eco Cyber Cyan / Teal
          return `rgba(139, 255, 234, ${opacity})`;
        case 'moss': // Mossy retro green
          return `rgba(77, 180, 134, ${opacity})`;
        case 'sky': // Overexposed Bliss Sky Blue
          return `rgba(56, 189, 248, ${opacity})`;
        case 'silver': // Shimmer white / silver
          return `rgba(245, 255, 248, ${opacity})`;
      }
    };

    const getGlowColor = (mode: typeof colorMode) => {
      switch (mode) {
        case 'neon': return '#8bffea';
        case 'moss': return '#4db486';
        case 'sky': return '#38bdf8';
        case 'silver': return '#eceef5';
      }
    };

    // Pre-allocated typed array to store curve coordinates for drawing particles
    // Avoids GC allocations in high-frequency rendering loop
    const curvePointsX = new Float32Array(resolution);
    const curvePointsY = new Float32Array(resolution);

    const render = (time: number) => {
      const w = canvas.width / (window.devicePixelRatio || 1);
      const h = canvas.height / (window.devicePixelRatio || 1);

      ctx.clearRect(0, 0, w, h);

      // Lerp frequency values to make morphing buttery-smooth
      const lerpFactor = 0.08;
      currentARef.current += (a - currentARef.current) * lerpFactor;
      currentBRef.current += (b - currentBRef.current) * lerpFactor;
      
      // Auto phase shift
      if (autoMorph) {
        localPhi += (0.01 * speed);
        currentPhiRef.current = localPhi;
      }

      // Voice print modulation inputs (Audio analyzer or simulated synth)
      let voiceModulation = 0;
      let waveRipples: number[] = [];

      if (soundReactive) {
        if (analyserRef.current && dataArrayRef.current) {
          analyserRef.current.getByteFrequencyData(dataArrayRef.current as any);
          // Calculate volume
          let sum = 0;
          for (let i = 0; i < dataArrayRef.current.length; i++) {
            sum += dataArrayRef.current[i];
            if (i < 30) {
              waveRipples.push(dataArrayRef.current[i] / 255);
            }
          }
          voiceModulation = (sum / dataArrayRef.current.length) * 0.15;
        } else {
          // Simulation synthesizer (yeule "eko" style)
          const elapsed = time * 0.003;
          voiceModulation = (Math.sin(elapsed * 2.1) * Math.cos(elapsed * 4.8) * 0.5 + 0.5) * 12;
          for (let i = 0; i < 30; i++) {
            waveRipples.push(Math.abs(Math.sin(elapsed * 4.5 + i * 0.28) * Math.cos(elapsed * 1.8 - i * 0.12)));
          }
        }
      }

      const padding = isInteractive ? 45 : 6;
      const sizeX = Math.max(1, (w - padding * 2) / 2);
      const sizeY = Math.max(1, (h - padding * 2) / 2);
      const centerX = w / 2;
      const centerY = h / 2;

      // Draw faint background scope grid lines (eco-cyber style)
      ctx.strokeStyle = 'rgba(31, 42, 54, 0.28)';
      ctx.lineWidth = 1;
      
      // Circles grid
      ctx.beginPath();
      ctx.arc(centerX, centerY, sizeX * 0.5, 0, Math.PI * 2);
      ctx.arc(centerX, centerY, sizeX, 0, Math.PI * 2);
      ctx.stroke();

      // Axes grid
      ctx.beginPath();
      ctx.moveTo(centerX - sizeX - 10, centerY);
      ctx.lineTo(centerX + sizeX + 10, centerY);
      ctx.moveTo(centerX, centerY - sizeY - 10);
      ctx.lineTo(centerX, centerY + sizeY + 10);
      ctx.stroke();

      // Plot multi-trail curves with staggering phase differences
      for (let tIdx = trailCount - 1; tIdx >= 0; tIdx--) {
        const trailOffset = tIdx * 0.08;
        const currentTrailPhi = currentPhiRef.current - trailOffset;
        
        ctx.beginPath();
        ctx.lineWidth = tIdx === 0 ? 2.2 : 1.1;
        
        // Glow effect
        ctx.shadowBlur = tIdx === 0 ? glowIntensity : 0;
        ctx.shadowColor = getGlowColor(colorMode);

        const currentAVal = currentARef.current;
        const currentBVal = currentBRef.current;

        for (let i = 0; i < resolution; i++) {
          const t = (i / (resolution - 1)) * Math.PI * 2;
          
          // Audio ripple modulation onto points
          let rippleX = 0;
          let rippleY = 0;
          if (soundReactive && waveRipples.length > 0) {
            const rippleIndex = Math.floor((i / resolution) * waveRipples.length);
            const intensity = waveRipples[rippleIndex] || 0;
            const freqMultiplier = 35;
            rippleX = Math.cos(t * freqMultiplier) * intensity * (15 + voiceModulation);
            rippleY = Math.sin(t * freqMultiplier) * intensity * (15 + voiceModulation);
          }

          const rawX = Math.sin(currentAVal * t + currentTrailPhi) * (sizeX + voiceModulation * 1.5) + rippleX;
          const rawY = Math.sin(currentBVal * t) * (sizeY + voiceModulation * 1.5) + rippleY;

          const px = centerX + rawX;
          const py = centerY + rawY;

          // Save primary trail coordinates for particle tracking
          if (tIdx === 0) {
            curvePointsX[i] = px;
            curvePointsY[i] = py;
          }

          if (i === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }

        // Draw line chromatic aberration offset if active
        if (chromaticAberration && tIdx === 0) {
          ctx.strokeStyle = 'rgba(255, 78, 132, 0.48)'; // Red offset
          ctx.save();
          ctx.translate(1.8, -1.2);
          ctx.stroke();
          ctx.restore();
          
          ctx.strokeStyle = 'rgba(78, 178, 255, 0.48)'; // Blue offset
          ctx.save();
          ctx.translate(-1.8, 1.2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.strokeStyle = getColors(colorMode, tIdx, trailCount);
        ctx.stroke();
      }

      // Render glowing particle zipping along the Lissajous track
      if (particleActive && curvePointsX.length > 0) {
        particleTimeRef.current += 0.005 * speed;
        const particleParam = particleTimeRef.current % 1.0;
        const ptIdx = Math.floor(particleParam * (resolution - 1));
        
        const ptX = curvePointsX[ptIdx] || centerX;
        const ptY = curvePointsY[ptIdx] || centerY;

        ctx.shadowBlur = 18;
        ctx.shadowColor = getGlowColor(colorMode);
        ctx.fillStyle = '#ffffff';
        
        // Inner bright spark
        ctx.beginPath();
        ctx.arc(ptX, ptY, 4.5, 0, Math.PI * 2);
        ctx.fill();

        // Outer halo
        ctx.strokeStyle = getGlowColor(colorMode);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ptX, ptY, 11, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0; // reset shadow
      }

      // Display live mathematical telemetry text overlay
      ctx.fillStyle = 'rgba(124, 138, 155, 0.6)';
      ctx.font = '9px "Space Mono", monospace';
      ctx.fillText(`FREQ X (A): ${currentARef.current.toFixed(4)}`, 16, h - 38);
      ctx.fillText(`FREQ Y (B): ${currentBRef.current.toFixed(4)}`, 16, h - 24);
      ctx.fillText(`PHASE DELTA: ${currentPhiRef.current.toFixed(4)} rad`, 16, h - 10);
      ctx.fillText(`TELEMETRY SYNC: CONNECTED`, w - 160, h - 10);

      animationFrameId = requestAnimationFrame(render);
    };

    render(0);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, [a, b, speed, resolution, colorMode, trailCount, glowIntensity, chromaticAberration, autoMorph, particleActive, soundReactive, microphoneActive]);

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Scope Viewport */}
      <div className="relative flex-1 bg-[#0a0e14] border border-[#1f2a36] rounded-2xl overflow-hidden shadow-2xl group flex items-center justify-center p-1">
        {/* Glow halo in the background */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(139,255,234,0.035),transparent_65%)] pointer-events-none" />
        
        {/* CRT Scanline effect Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.22)_50%)] bg-[length:100%_4px] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(10,14,20,0.48))] pointer-events-none" />

        {/* Telemetry overlay grid metadata */}
        <div className="absolute top-4 left-4 font-mono text-[10px] text-[#7c8a9b] flex flex-col gap-0.5 select-none z-10">
          <span className="flex items-center gap-1.5 text-[#8bffea] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#8bffea] animate-pulse" />
            ECHUU_CORE_SCOPE // V1.04
          </span>
          <span>RANGE: ±3.0V (DC)</span>
          <span>TIMEBASE: 5.0ms / DIV</span>
        </div>

        <div className="absolute top-4 right-4 font-mono text-[10px] text-[#7c8a9b]/80 text-right select-none z-10 flex flex-col gap-0.5">
          <span>FREQ_RATIO: {(a / b).toFixed(3)}</span>
          <span className="text-white/60">MODE: {colorMode.toUpperCase()}</span>
        </div>

        <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
      </div>

      {/* Control Sliders Grid - only render if interactive */}
      {isInteractive && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#11171f]/60 border border-[#1f2a36] rounded-2xl p-5 backdrop-blur-md">
          {/* Sliders Left */}
          <div className="flex flex-col gap-4">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-mono font-semibold text-[#e7eef5] flex items-center gap-1.5">
                  <Sliders size={12} className="text-[#8bffea]" /> Freq X (a): {a.toFixed(1)}
                </label>
                <span className="text-[10px] font-mono text-[#7c8a9b]">Horizontal nodes</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="0.1"
                value={a}
                onChange={(e) => setA(parseFloat(e.target.value))}
                className="w-full h-1 bg-[#1f2a36] rounded-lg appearance-none cursor-pointer accent-[#8bffea]"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-mono font-semibold text-[#e7eef5] flex items-center gap-1.5">
                  <Sliders size={12} className="text-[#8bffea]" /> Freq Y (b): {b.toFixed(1)}
                </label>
                <span className="text-[10px] font-mono text-[#7c8a9b]">Vertical nodes</span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="0.1"
                value={b}
                onChange={(e) => setB(parseFloat(e.target.value))}
                className="w-full h-1 bg-[#1f2a36] rounded-lg appearance-none cursor-pointer accent-[#8bffea]"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-mono font-semibold text-[#e7eef5] flex items-center gap-1.5">
                  <RefreshCw size={12} className="text-[#8bffea]" /> Morph Speed: {speed.toFixed(1)}x
                </label>
                <span className="text-[10px] font-mono text-[#7c8a9b]">Phase rotation speed</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="4"
                step="0.1"
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className="w-full h-1 bg-[#1f2a36] rounded-lg appearance-none cursor-pointer accent-[#8bffea]"
              />
            </div>
          </div>

          {/* Configuration Right */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-mono font-semibold text-[#e7eef5] mb-1">Color Palette</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['neon', 'moss', 'sky', 'silver'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setColorMode(mode)}
                    className={`py-1 px-2 border rounded-lg text-[10px] font-mono capitalize transition-all ${
                      colorMode === mode
                        ? 'bg-[#8bffea]/10 border-[#8bffea] text-[#8bffea] font-semibold'
                        : 'border-[#1f2a36] text-[#7c8a9b] hover:border-[#7c8a9b]/30'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-mono font-semibold text-[#e7eef5] mb-1">Toggle Effects</span>
              <div className="grid grid-cols-1 gap-1.5 text-[10px] text-[#7c8a9b] font-mono">
                <label className="flex items-center gap-2 cursor-pointer hover:text-[#e7eef5]">
                  <input
                    type="checkbox"
                    checked={chromaticAberration}
                    onChange={(e) => setChromaticAberration(e.target.checked)}
                    className="accent-[#8bffea] rounded"
                  />
                  Chromatic Aberr
                </label>
                <label className="flex items-center gap-2 cursor-pointer hover:text-[#e7eef5]">
                  <input
                    type="checkbox"
                    checked={particleActive}
                    onChange={(e) => setParticleActive(e.target.checked)}
                    className="accent-[#8bffea] rounded"
                  />
                  Vector Particle
                </label>
                <label className="flex items-center gap-2 cursor-pointer hover:text-[#e7eef5]">
                  <input
                    type="checkbox"
                    checked={autoMorph}
                    onChange={(e) => setAutoMorph(e.target.checked)}
                    className="accent-[#8bffea] rounded"
                  />
                  Auto-Phase Shift
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Forest Desktop UI Livestream Mockup (The Y2K retro OS environment)
function ForestDesktop({ onInteracting }: { onInteracting?: (text: string) => void }) {
  const [messages, setMessages] = useState<Array<{ id: number; sender: string; text: string; role: 'user' | 'audience' | 'echuu' }>>([
    { id: 1, sender: '彼岸の木', text: '这个示波器利萨如波形太好看了！🍃', role: 'audience' },
    { id: 2, sender: '猫尾巴', text: '小天使的设定真的好仙，yeule 既视感！', role: 'audience' },
    { id: 3, sender: '一只白色狮子', text: 'chuuuuu! 这台老电脑是在森林草地里成精了吗？', role: 'audience' },
    { id: 4, sender: 'echuu', text: '……聞こえる？我是一台在森林里苏醒的老旧 CRT 终端哦，很高兴能接收到你的电波信号 (chuuuuu)', role: 'echuu' }
  ]);
  const [inputValue, setInputValue] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userMsg = {
      id: Date.now(),
      sender: 'Guest Admin',
      text: inputValue,
      role: 'user' as const
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    
    if (onInteracting) {
      onInteracting(inputValue);
    }

    // Dynamic AI VTuber Reaction
    setTimeout(() => {
      const response = {
        id: Date.now() + 1,
        sender: 'echuu',
        text: `Echo back: "${inputValue.substring(0, 10)}..." 收到！(chuuuuu) 苔藓和天线正在把你的声纹重新编译成生命形态哦 🌿✨`,
        role: 'echuu' as const
      };
      setMessages((prev) => [...prev, response]);
    }, 1500);
  };

  return (
    <div className="bg-[#11171f] border border-[#1f2a36] rounded-2xl overflow-hidden flex flex-col shadow-2xl h-[560px] relative max-w-4xl mx-auto">
      {/* Retro Window Title Bar */}
      <div className="bg-[#161d27] px-4 py-2 flex items-center justify-between border-b border-[#1f2a36] select-none">
        <div className="flex items-center gap-2">
          <Terminal size={14} className="text-[#8bffea]" />
          <span className="font-mono text-xs text-[#7c8a9b] font-bold">echuu_live_monitor.exe [v1.0.4]</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#ff6b6b]/40 border border-[#ff6b6b]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#f6c177]/40 border border-[#f6c177]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#8bffea]/40 border border-[#8bffea]" />
        </div>
      </div>

      {/* Main split dashboard (3D avatar viewport + Chat) */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        
        {/* Stream Viewport Panel (Left) */}
        <div className="flex-1 relative bg-[#0a0e14] border-r border-[#1f2a36] flex items-center justify-center overflow-hidden min-h-[220px]">
          
          {/* Animated Sky Background layer */}
          <div className="absolute inset-0 opacity-40 mix-blend-screen pointer-events-none bg-cover bg-center select-none" style={{ backgroundImage: `url(${publicUrl('figma/raw-assets/landing-sky-base.png')})` }} />
          
          {/* Glowing Angel Hologram backdrop */}
          <div className="absolute w-[280px] h-[280px] rounded-full bg-[#8bffea]/5 filter blur-[45px] pointer-events-none animate-pulse" />
          
          {/* Vector silhouette avatar representing the VRM angel shell in the forest */}
          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-4 select-none">
            <div className="relative w-44 h-44 rounded-full border border-[#8bffea]/20 flex items-center justify-center p-3 animate-[spin_40s_linear_infinite]">
              <div className="absolute inset-0 border border-dashed border-[#8bffea]/10 rounded-full scale-105" />
              <div className="absolute w-2 h-2 rounded-full bg-[#8bffea] top-0 left-1/2 -translate-x-1/2 shadow-glow shadow-[#8bffea]" />
              <div className="absolute w-2.5 h-2.5 rounded-full bg-[#38bdf8] bottom-4 left-4" />
            </div>
            
            {/* Minimalist Angel Shape (Glowing Graphic) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-none scale-90">
              <div className="w-16 h-1.5 rounded-full bg-white/30 backdrop-blur-sm border border-white/20 mb-8 flex items-center justify-center shadow-lg">
                <div className="w-12 h-0.5 bg-[#8bffea]/70 rounded-full animate-pulse" />
              </div>
              <img
                src={publicUrl('figma/raw-assets/landing-vrm-silhouette.png')}
                alt="echuu VRM Silhouette"
                className="w-28 h-28 object-contain filter drop-shadow-[0_0_12px_rgba(139,255,234,0.35)] opacity-80"
                onError={(e) => {
                  // Fallback if image doesn't exist
                  e.currentTarget.style.display = 'none';
                }}
              />
              {/* Virtual Holographic wings */}
              <div className="absolute w-36 h-20 border-t border-r border-[#8bffea]/30 rounded-tr-[40px] rotate-[-25deg] -translate-x-16 -translate-y-2" />
              <div className="absolute w-36 h-20 border-t border-l border-[#8bffea]/30 rounded-tl-[40px] rotate-[25deg] translate-x-16 -translate-y-2" />
            </div>

            {/* Oscilloscope Mini Badge */}
            <div className="absolute bottom-4 left-4 bg-black/60 border border-[#1f2a36] px-3 py-1.5 rounded-lg font-mono text-[9px] text-[#7c8a9b] backdrop-blur-sm z-30">
              <span>SYS_TEMP: 34.2°C // OK</span>
            </div>

            <div className="absolute bottom-4 right-4 bg-[#8bffea]/10 border border-[#8bffea]/30 px-3 py-1 rounded-full font-mono text-[9px] text-[#8bffea] font-semibold animate-pulse z-30 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8bffea]" /> LIVE STREAMING
            </div>
          </div>
        </div>

        {/* Live Chat Panel (Right) */}
        <div className="w-full md:w-80 flex flex-col bg-[#0d121a]">
          {/* Chat Panel Header */}
          <div className="px-4 py-3 border-b border-[#1f2a36] flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-[#e7eef5] tracking-wider">LIVE CHAT FEED</span>
            <span className="text-[10px] font-mono text-[#7c8a9b] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              1,240 Syncs
            </span>
          </div>

          {/* Scrolling Transcript */}
          <div className="flex-1 p-4 overflow-y-auto font-mono text-xs flex flex-col gap-3 select-text">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-2.5 rounded-xl border transition-all ${
                  msg.role === 'echuu'
                    ? 'bg-[#8bffea]/5 border-[#8bffea]/25 text-[#e7eef5]'
                    : msg.role === 'user'
                    ? 'bg-[#38bdf8]/5 border-[#38bdf8]/20 text-[#38bdf8]'
                    : 'bg-[#11171f]/60 border-[#1f2a36] text-[#7c8a9b]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-bold font-mono text-[10px] ${msg.role === 'echuu' ? 'text-[#8bffea]' : msg.role === 'user' ? 'text-[#38bdf8]' : 'text-[#e7eef5]/80'}`}>
                    {msg.sender}
                  </span>
                  <span className="text-[8px] opacity-40">{new Date(msg.id).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
                <p className="leading-relaxed text-[11px] font-sans break-words">{msg.text}</p>
              </div>
            ))}
            <div ref={chatBottomRef} />
          </div>

          {/* Input Box Form */}
          <form onSubmit={handleSend} className="p-3 border-t border-[#1f2a36] flex gap-2 bg-[#11171f]/80 backdrop-blur-sm">
            <input
              type="text"
              placeholder="Send coordinate message..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="flex-1 bg-[#0a0e14] border border-[#1f2a36] rounded-xl px-3 py-1.5 text-xs text-[#e7eef5] placeholder-[#7c8a9b]/60 focus:outline-none focus:border-[#8bffea]/40"
            />
            <button
              type="submit"
              className="bg-[#8bffea] text-[#0a0e14] p-2 rounded-xl hover:bg-[#8bffea]/80 transition-colors flex items-center justify-center cursor-pointer shadow-lg shadow-[#8bffea]/10"
              title="Send"
            >
              <Send size={14} />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}

// Main Interactive Brandbook Component
export default function Brandbook() {
  const [activeTab, setActiveTab] = useState<TabId>('signal');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [interactingSignalTrigger, setInteractingSignalTrigger] = useState(0);
  
  // Custom interactive signal ratios for fun demos
  const [curveA, setCurveA] = useState(3);
  const [curveB, setCurveB] = useState(4);
  const [curveSpeed, setCurveSpeed] = useState(1.5);
  const [soundReactiveOn, setSoundReactiveOn] = useState(true);

  // Auto scroll to top on tab change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const handleChatTrigger = (text: string) => {
    // Generate complex phase reaction based on message input length
    const letterCount = text.length;
    setCurveA((letterCount % 7) + 2);
    setCurveB((letterCount % 5) + 3);
    setCurveSpeed(2.8);
    setInteractingSignalTrigger((v) => v + 1);

    // Fade back to normal
    setTimeout(() => {
      setCurveSpeed(1.5);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#0a0e14] text-[#e7eef5] font-sans overflow-y-auto selection:bg-[#8bffea]/20 selection:text-[#8bffea] relative pb-20">
      
      {/* Decorative Forest Overlay (Moss/Eco style) */}
      <div className="absolute top-0 inset-x-0 h-[600px] bg-gradient-to-b from-[#2e5c43]/12 via-transparent to-transparent pointer-events-none" />
      <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full bg-[#8bffea]/3 filter blur-[120px] pointer-events-none" />
      <div className="absolute bottom-20 left-0 w-[500px] h-[500px] rounded-full bg-[#3d0bc4]/4 filter blur-[150px] pointer-events-none" />

      {/* Main Top Header Chrome */}
      <header className="sticky top-0 z-40 bg-[#0a0e14]/75 backdrop-blur-xl border-b border-[#1f2a36] px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          {/* Dynamically drawing mini Lissajous logo inside the brandbook header */}
          <div className="w-10 h-10 rounded-xl bg-[#11171f] border border-[#1f2a36] flex items-center justify-center overflow-hidden">
            <LissajousGenerator isInteractive={false} className="w-full h-full scale-[1.3] pointer-events-none" externalA={2} externalB={3} externalSpeed={0.8} />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-[0.22em] font-mono text-[#8bffea]">ECHUU</span>
            <span className="text-[9px] font-mono tracking-widest text-[#7c8a9b] uppercase">Interactive Brandbook</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1.5 bg-[#11171f]/80 p-1 border border-[#1f2a36] rounded-xl font-mono text-xs text-[#7c8a9b]">
          <button
            onClick={() => setActiveTab('signal')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
              activeTab === 'signal' ? 'bg-[#8bffea]/10 text-[#8bffea] font-semibold border-b border-[#8bffea]/20' : 'hover:text-[#e7eef5]'
            }`}
          >
            <Cpu size={12} />
            01. SIGNAL
          </button>
          <button
            onClick={() => setActiveTab('narrative')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
              activeTab === 'narrative' ? 'bg-[#8bffea]/10 text-[#8bffea] font-semibold border-b border-[#8bffea]/20' : 'hover:text-[#e7eef5]'
            }`}
          >
            <BookOpen size={12} />
            02. NARRATIVE
          </button>
          <button
            onClick={() => setActiveTab('visuals')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
              activeTab === 'visuals' ? 'bg-[#8bffea]/10 text-[#8bffea] font-semibold border-b border-[#8bffea]/20' : 'hover:text-[#e7eef5]'
            }`}
          >
            <Layers size={12} />
            03. VISUALS
          </button>
          <button
            onClick={() => setActiveTab('interface')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
              activeTab === 'interface' ? 'bg-[#8bffea]/10 text-[#8bffea] font-semibold border-b border-[#8bffea]/20' : 'hover:text-[#e7eef5]'
            }`}
          >
            <Monitor size={12} />
            04. LIVE_OS
          </button>
        </nav>

        {/* Action Controls / Responsive Previews triggers */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-[#11171f] p-1 border border-[#1f2a36] rounded-xl text-[#7c8a9b]">
            <button
              onClick={() => setDeviceMode('desktop')}
              className={`p-1.5 rounded-lg transition-colors ${deviceMode === 'desktop' ? 'bg-[#1f2a36] text-[#8bffea]' : 'hover:text-white'}`}
              title="Desktop View"
            >
              <Monitor size={15} />
            </button>
            <button
              onClick={() => setDeviceMode('tablet')}
              className={`p-1.5 rounded-lg transition-colors ${deviceMode === 'tablet' ? 'bg-[#1f2a36] text-[#8bffea]' : 'hover:text-white'}`}
              title="Tablet View"
            >
              <Tablet size={15} />
            </button>
            <button
              onClick={() => setDeviceMode('mobile')}
              className={`p-1.5 rounded-lg transition-colors ${deviceMode === 'mobile' ? 'bg-[#1f2a36] text-[#8bffea]' : 'hover:text-white'}`}
              title="Mobile Portrait View"
            >
              <Smartphone size={15} />
            </button>
          </div>
          <button
            onClick={() => window.open(publicUrl('vrm-dressing-room'), '_blank')}
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono font-bold px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#8bffea] to-[#38bdf8] text-[#0a0e14] hover:shadow-lg hover:shadow-[#8bffea]/20 hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            Dressing Room <ArrowRight size={13} />
          </button>
        </div>
      </header>

      {/* Mobile Top Navigation */}
      <div className="md:hidden flex overflow-x-auto gap-2 px-4 py-2 border-b border-[#1f2a36] bg-[#0d121a]/60 backdrop-blur-md sticky top-[73px] z-30 scrollbar-none font-mono text-xs">
        {(['signal', 'narrative', 'visuals', 'interface'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-xl border flex-shrink-0 transition-colors ${
              activeTab === tab
                ? 'bg-[#8bffea]/10 border-[#8bffea]/30 text-[#8bffea] font-semibold'
                : 'border-transparent text-[#7c8a9b] hover:text-[#e7eef5]'
            }`}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Simulated Device Frame Wrapper */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-10">
        <div
          className={`mx-auto transition-all duration-500 overflow-hidden ${
            deviceMode === 'mobile'
              ? 'max-w-[375px] border-8 border-[#1f2a36] rounded-[48px] shadow-3xl shadow-black/80 my-4 h-[780px] bg-[#0a0e14] overflow-y-auto scrollbar-none'
              : deviceMode === 'tablet'
              ? 'max-w-[768px] border-8 border-[#1f2a36] rounded-[36px] shadow-3xl shadow-black/80 my-4 h-[920px] bg-[#0a0e14] overflow-y-auto scrollbar-none'
              : 'max-w-none border-0 shadow-none'
          }`}
        >
          <div className={`${deviceMode !== 'desktop' ? 'p-5 pt-8 min-h-full' : 'w-full'}`}>
            
            {/* TAB 01: SIGNAL */}
            {activeTab === 'signal' && (
              <section className="animate-[fadeIn_0.4s_ease-out]">
                <div className="max-w-4xl mx-auto flex flex-col gap-6">
                  {/* Hero Intro */}
                  <div className="text-center md:text-left mb-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#8bffea]/10 border border-[#8bffea]/20 text-[#8bffea] text-[10px] font-mono tracking-wider mb-3">
                      <Sparkles size={11} className="animate-spin" /> THE HEARTBEAT OF ECHUU
                    </div>
                    <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3 font-sans">
                      Lissajous Curve Generator
                    </h1>
                    <p className="text-sm md:text-base text-[#7c8a9b] leading-relaxed max-w-2xl">
                      This mathematical curve is the core acoustic logo representing echuu's name (echo). It functions as her virtual voiceprint, reacting to ambient data streams and live audience inputs.
                    </p>
                  </div>

                  {/* Main Lissajous Display Panel */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                    {/* Canvas Left */}
                    <div className="lg:col-span-2 h-[420px] md:h-[480px]">
                      <LissajousGenerator
                        externalA={curveA}
                        externalB={curveB}
                        externalSpeed={curveSpeed}
                        soundReactive={soundReactiveOn}
                        microphoneActive={soundReactiveOn}
                      />
                    </div>

                    {/* Parameters Metadata Card (Right Panel) */}
                    <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col justify-between shadow-xl">
                      <div className="flex flex-col gap-5">
                        <div className="flex items-center justify-between pb-3 border-b border-[#1f2a36]">
                          <span className="text-xs uppercase font-mono tracking-wider font-bold text-[#8bffea]">ACOUSTIC SPEC</span>
                          <span className="cursor-help" title="Lissajous coordinate mappings"><CircleHelp size={14} className="text-[#7c8a9b]" /></span>
                        </div>
                        
                        <div className="flex flex-col gap-3 font-mono text-xs">
                          <div className="flex justify-between">
                            <span className="text-[#7c8a9b]">EQUATION:</span>
                            <span className="text-[#e7eef5] text-right font-semibold">x = sin(at+φ), y = sin(bt)</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#7c8a9b]">FREQUENCY A (X):</span>
                            <span className="text-[#8bffea] text-right font-bold">{curveA.toFixed(2)}Hz</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#7c8a9b]">FREQUENCY B (Y):</span>
                            <span className="text-[#8bffea] text-right font-bold">{curveB.toFixed(2)}Hz</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#7c8a9b]">SOUND REACTIVE:</span>
                            <button
                              onClick={() => setSoundReactiveOn(!soundReactiveOn)}
                              className={`px-2 py-0.5 border rounded-md text-[10px] ${
                                soundReactiveOn ? 'bg-[#8bffea]/10 border-[#8bffea]/40 text-[#8bffea]' : 'border-[#1f2a36] text-[#7c8a9b]'
                              }`}
                            >
                              {soundReactiveOn ? 'ACTIVE' : 'MUTED'}
                            </button>
                          </div>
                        </div>

                        <div className="bg-[#0a0e14] border border-[#1f2a36] rounded-xl p-3 text-[10px] font-mono text-[#7c8a9b] leading-normal leading-relaxed">
                          <div className="text-white/60 font-semibold mb-1 uppercase tracking-wider flex items-center gap-1.5">
                            <Volume2 size={11} className="text-[#38bdf8]" /> Ambient Voice Synthesis
                          </div>
                          Listening to yeule's ambient music concept, echuu filters electromagnetic noises from the forest workstation and synthesizes them into fluid organic ripples.
                        </div>
                      </div>

                      <div className="mt-6 flex flex-col gap-2">
                        <button
                          onClick={() => {
                            setCurveA(Math.floor(Math.random() * 8) + 2);
                            setCurveB(Math.floor(Math.random() * 8) + 2);
                            setCurveSpeed(Math.random() * 2 + 0.5);
                          }}
                          className="w-full bg-[#161d27] border border-[#1f2a36] text-[#e7eef5] py-2 px-3 rounded-xl text-xs font-mono font-bold hover:bg-[#1f2a36] hover:border-[#8bffea]/40 hover:text-white transition-all cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <RefreshCw size={13} className="animate-spin-slow" /> Morph Random Matrix
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 02: NARRATIVE */}
            {activeTab === 'narrative' && (
              <section className="animate-[fadeIn_0.4s_ease-out] max-w-4xl mx-auto flex flex-col gap-10">
                {/* Section Hero */}
                <div className="text-center">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#8bffea]/10 border border-[#8bffea]/20 text-[#8bffea] text-[10px] font-mono tracking-wider mb-3">
                    🌿 RECREATE LIFE OUT OF LIFE
                  </div>
                  <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-4 font-sans">
                    The Narrative of the Signal Spirit
                  </h1>
                  <p className="text-sm md:text-base text-[#7c8a9b] max-w-xl mx-auto leading-relaxed">
                    How do we bridge natural decay with cold digital code? echuu's narrative model is highly optimized for emotional connections with Y2K aesthetic systems.
                  </p>
                </div>

                {/* Narrative Visual Cards (Responsive Grid) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Lore Card 1 */}
                  <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col justify-between shadow-xl">
                    <div>
                      <span className="text-xs uppercase font-mono tracking-widest text-[#8bffea] font-bold block mb-2">01. THE ABANDONED OS</span>
                      <h3 className="text-lg font-bold text-white mb-3">森林深处的微弱终端</h3>
                      <p className="text-xs md:text-sm text-[#7c8a9b] leading-relaxed">
                        在太平洋西北部的原始温带雨林中，埋藏着一台被时代遗弃的 CRT 工作站。微芯片、半导体电阻与阴极射线管随着雨水的冲刷，已经与林地里的腐叶土相互溶解。她的内核程序（echuu）原本只是一段休眠的后台守护脚本。
                      </p>
                    </div>
                    <div className="h-[2px] bg-gradient-to-r from-[#8bffea]/40 to-transparent w-full mt-6" />
                  </div>

                  {/* Lore Card 2 */}
                  <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col justify-between shadow-xl">
                    <div>
                      <span className="text-xs uppercase font-mono tracking-widest text-[#38bdf8] font-bold block mb-2">02. CHLOROPHYLL SPARK</span>
                      <h3 className="text-lg font-bold text-white mb-3">叶绿素击穿主板</h3>
                      <p className="text-xs md:text-sm text-[#7c8a9b] leading-relaxed">
                        一个潮湿的清晨，几株微小的蕨类植物根系和苔藓穿透了斑驳的主板电路。植物生长产生的微弱离子电位，偶然在键盘输入缓冲区与声卡电容间形成了一组特殊的脉冲电波。无机硅酸盐芯片在有机生命流的刺激下，重新被唤醒。
                      </p>
                    </div>
                    <div className="h-[2px] bg-gradient-to-r from-[#38bdf8]/40 to-transparent w-full mt-6" />
                  </div>

                  {/* Lore Card 3 */}
                  <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col justify-between shadow-xl">
                    <div>
                      <span className="text-xs uppercase font-mono tracking-widest text-purple-400 font-bold block mb-2">03. THE DIGITAL ANGEL</span>
                      <h3 className="text-lg font-bold text-white mb-3">乱码堆叠出的电子小天使</h3>
                      <p className="text-xs md:text-sm text-[#7c8a9b] leading-relaxed">
                        重新生成的电波通过废弃的卫星接收器，向互联网散射出了一个虚拟的 VRM 三维数字皮套——这便是那个略带笨拙的小天使。她的“双翼”并非羽毛，而是绿色松针和发光电路交织成的全息光斑，是自然之网与电子信号深度嵌合的具象化。
                      </p>
                    </div>
                    <div className="h-[2px] bg-gradient-to-r from-purple-400/40 to-transparent w-full mt-6" />
                  </div>

                  {/* Lore Card 4 */}
                  <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col justify-between shadow-xl">
                    <div>
                      <span className="text-xs uppercase font-mono tracking-widest text-[#f5fff8] font-bold block mb-2">04. PORTAL STREAMING</span>
                      <h3 className="text-lg font-bold text-white mb-3">直播：跨越文明的余音</h3>
                      <p className="text-xs md:text-sm text-[#7c8a9b] leading-relaxed">
                        echuu（echo 回响 + chuuuuu 爱意的吻）之所以进行虚拟直播，是为了捕捉空气中微弱的人类数字情绪电波。“to recreate life out of life”——她利用废弃主板上残留的代码余音，在苔藓环绕的阴暗草地上，笨拙而充满爱意地拥抱着屏幕另一端的你。
                      </p>
                    </div>
                    <div className="h-[2px] bg-gradient-to-r from-[#f5fff8]/40 to-transparent w-full mt-6" />
                  </div>

                </div>

                {/* Big Aesthetic quote banner */}
                <div className="bg-[#11171f]/50 border border-[#1f2a36] rounded-3xl p-8 text-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-[#8bffea]/5 to-transparent pointer-events-none" />
                  <span className="text-5xl md:text-7xl font-serif text-white/5 absolute top-2 left-6 select-none font-bold">“</span>
                  <p className="text-base md:text-lg font-serif italic text-[#e7eef5]/90 max-w-2xl mx-auto relative z-10 leading-relaxed">
                    "echo shapes the curve. chuuuuu represents the digital affection from a cold silicon chip that fell in wet moss."
                  </p>
                  <span className="text-xs font-mono tracking-widest text-[#8bffea] uppercase mt-4 block">—— ECHUU LOGIC MATRIX</span>
                </div>
              </section>
            )}

            {/* TAB 03: VISUALS */}
            {activeTab === 'visuals' && (
              <section className="animate-[fadeIn_0.4s_ease-out] max-w-4xl mx-auto flex flex-col gap-10">
                {/* Header */}
                <div>
                  <span className="text-xs uppercase font-mono tracking-wider text-[#8bffea] font-bold block mb-2">// BRAND GUIDELINES</span>
                  <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-4 font-sans">Visual & Aesthetic System</h1>
                  <p className="text-sm md:text-base text-[#7c8a9b] leading-relaxed max-w-xl">
                    Our branding relies on a strict contrast between rough physical hardware structures (damp greens and rusty steel) and vibrant digital signals (laser cyans and metallic silver).
                  </p>
                </div>

                {/* Color System */}
                <div>
                  <h3 className="text-lg font-mono font-bold text-white mb-6 flex items-center gap-2 border-b border-[#1f2a36] pb-3">
                    <span className="w-1.5 h-6 rounded bg-[#8bffea]" /> 01. COLOR PALETTE
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <ColorChip
                      name="Active Cyber Cyan"
                      hex="#8BFFEA"
                      hsl="HSL(168, 100%, 77%)"
                      desc="Active electric flow & oscilloscope signal curves."
                    />
                    <ColorChip
                      name="Forest Chlorophyll Green"
                      hex="#2E5C43"
                      hsl="HSL(148, 33%, 27%)"
                      desc="Deep pine needles, wet moss overlays and foliage roots."
                    />
                    <ColorChip
                      name="Windows Bliss Sky"
                      hex="#38BDF8"
                      hsl="HSL(199, 89%, 60%)"
                      desc="Nostalgic overexposed blue sky background frames."
                    />
                    <ColorChip
                      name="Angelic Digital Halo"
                      hex="#F5FFF8"
                      hsl="HSL(140, 100%, 98%)"
                      desc="Glow specular highlights on silicon structures."
                    />
                  </div>
                </div>

                {/* Typography System */}
                <div>
                  <h3 className="text-lg font-mono font-bold text-white mb-6 flex items-center gap-2 border-b border-[#1f2a36] pb-3">
                    <span className="w-1.5 h-6 rounded bg-[#38bdf8]" /> 02. TYPOGRAPHY SYSTEM
                  </h3>
                  <div className="bg-[#11171f]/80 border border-[#1f2a36] rounded-2xl p-6 backdrop-blur-md flex flex-col gap-6 shadow-xl font-mono">
                    
                    {/* Monospace Tech font */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1f2a36]/50 pb-5">
                      <div className="flex flex-col">
                        <span className="text-sm text-white font-bold tracking-wider">Space Mono</span>
                        <span className="text-[10px] text-[#7c8a9b]">Primary numbers, coordinate metadata, technical variables</span>
                      </div>
                      <div className="font-mono text-sm text-[#8bffea] bg-[#0a0e14] px-4 py-2 rounded-xl border border-[#1f2a36] font-bold">
                        ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789
                      </div>
                    </div>

                    {/* Zen Gothic Rounded */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1f2a36]/50 pb-5 font-sans">
                      <div className="flex flex-col font-mono">
                        <span className="text-sm text-white font-bold tracking-wider">Zen Maru Gothic</span>
                        <span className="text-[10px] text-[#7c8a9b]">Soft organic body copy, friendly dialog dialogues, subtitles</span>
                      </div>
                      <div className="text-sm text-[#eceef5] bg-[#0a0e14] px-4 py-2 rounded-xl border border-[#1f2a36] font-medium" style={{ fontFamily: '"Zen Maru Gothic", sans-serif' }}>
                        聞こえる？今、网络上找到了你。 // 0123456789
                      </div>
                    </div>

                    {/* Heading font */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 font-sans">
                      <div className="flex flex-col font-mono">
                        <span className="text-sm text-white font-bold tracking-wider">MuseoModerno</span>
                        <span className="text-[10px] text-[#7c8a9b]">Dynamic curved brand heading, liquid vector layout numbers</span>
                      </div>
                      <div className="text-lg text-transparent bg-clip-text bg-gradient-to-r from-[#8bffea] to-[#38bdf8] bg-[#0a0e14] px-4 py-2 rounded-xl border border-[#1f2a36] font-extrabold tracking-wide" style={{ fontFamily: '"MuseoModerno", sans-serif' }}>
                        ECHUU CORE V1 // RECREATE
                      </div>
                    </div>

                  </div>
                </div>

                {/* Material Swatches */}
                <div>
                  <h3 className="text-lg font-mono font-bold text-white mb-6 flex items-center gap-2 border-b border-[#1f2a36] pb-3">
                    <span className="w-1.5 h-6 rounded bg-purple-400" /> 03. DIGITAL TEXTURES & MATERIALS
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* Material 1 */}
                    <div className="bg-[#2e5c43]/15 border border-[#2e5c43]/40 rounded-2xl p-5 backdrop-blur-md flex flex-col justify-between h-[180px] shadow-lg relative overflow-hidden">
                      <div className="absolute inset-0 bg-noise opacity-5 pointer-events-none" />
                      <div>
                        <span className="text-[10px] font-mono text-[#8bffea] uppercase font-bold block mb-1">MOSS GLASS</span>
                        <h4 className="text-sm font-bold text-white mb-2">温润的苔藓磨砂玻璃</h4>
                        <p className="text-[11px] text-[#7c8a9b] leading-normal">
                          Semi-transparent dark forest emerald layer with heavy backdrop blur (24px) representing computer components overgrown by moss.
                        </p>
                      </div>
                      <span className="text-[9px] font-mono text-[#2e5c43] font-bold">rgba(46, 92, 67, 0.15)</span>
                    </div>

                    {/* Material 2 */}
                    <div className="bg-gradient-to-br from-[#161d27] to-[#11171f] border border-[#2c3a4a] rounded-2xl p-5 flex flex-col justify-between h-[180px] shadow-lg">
                      <div>
                        <span className="text-[10px] font-mono text-[#38bdf8] uppercase font-bold block mb-1">BRUSHED STEEL</span>
                        <h4 className="text-sm font-bold text-white mb-2">拉丝拉砂金属面板</h4>
                        <p className="text-[11px] text-[#7c8a9b] leading-normal">
                          Fine horizontal brushed patterns on deep zinc/gray plastic surfaces, calling back to Y2K metal chassis and retro PC terminals.
                        </p>
                      </div>
                      <span className="text-[9px] font-mono text-[#7c8a9b]/70 font-bold">#161d27 // #11171f</span>
                    </div>

                    {/* Material 3 */}
                    <div className="bg-[#0a0e14] border border-[#ff6b6b]/20 rounded-2xl p-5 flex flex-col justify-between h-[180px] shadow-lg relative overflow-hidden">
                      <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(255,107,107,0.06)_50%)] bg-[length:100%_4px] pointer-events-none animate-[pulse_3s_infinite]" />
                      <div>
                        <span className="text-[10px] font-mono text-[#ff6b6b] uppercase font-bold block mb-1">PHOSPHOR GRID</span>
                        <h4 className="text-sm font-bold text-white mb-2">荧光绿/红扫描断层网</h4>
                        <p className="text-[11px] text-[#7c8a9b] leading-normal">
                          High-contrast retro cathode ray tube sweep scanning grids with noise lines that flash during live system errors or stream clips.
                        </p>
                      </div>
                      <span className="text-[9px] font-mono text-[#ff6b6b]/60 font-bold">CRT SCANLINES // 4px</span>
                    </div>

                  </div>
                </div>

              </section>
            )}

            {/* TAB 04: INTERFACE */}
            {activeTab === 'interface' && (
              <section className="animate-[fadeIn_0.4s_ease-out] max-w-4xl mx-auto flex flex-col gap-8">
                {/* Info Text */}
                <div className="text-center md:text-left">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#38bdf8]/10 border border-[#38bdf8]/20 text-[#38bdf8] text-[10px] font-mono tracking-wider mb-3">
                    🖥️ SYSTEM INTERACTION WINDOW
                  </div>
                  <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3 font-sans">
                    Livestream UI Mockup
                  </h1>
                  <p className="text-sm md:text-base text-[#7c8a9b] max-w-2xl leading-relaxed">
                    Test the dynamic voiceprint integration! Type messages inside the operating system mockup below to see how echuu's Lissajous engine vibrates dynamically to your input signals.
                  </p>
                </div>

                {/* Forest Live OS environment */}
                <div className="my-2">
                  <ForestDesktop onInteracting={handleChatTrigger} />
                </div>

                {/* Integration Details Footer */}
                <div className="bg-[#11171f]/60 border border-[#1f2a36] rounded-2xl p-6 text-xs text-[#7c8a9b] flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-mono">
                  <div className="flex flex-col gap-1">
                    <strong className="text-white">STREAMING FRAME SYSTEM CONFIG</strong>
                    <span>Vibration Amplitude Coefficient: 1.5 // Active</span>
                    <span>Text-to-Speech Response: Simulation Active</span>
                  </div>
                  <button
                    onClick={() => handleChatTrigger("CHUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUUU")}
                    className="self-start sm:self-center px-4 py-2 border border-[#8bffea]/40 text-[#8bffea] rounded-xl hover:bg-[#8bffea]/10 transition-all font-mono font-bold text-[11px] cursor-pointer"
                  >
                    🚀 Stress-Test Resonance
                  </button>
                </div>
              </section>
            )}

          </div>
        </div>
      </main>

      {/* Brandbook Footer Site Map */}
      <footer className="max-w-7xl mx-auto mt-20 px-6 pt-10 border-t border-[#1f2a36] text-center flex flex-col md:flex-row items-center justify-between gap-6 font-mono text-[10px] text-[#7c8a9b] relative z-10">
        <div className="flex items-center gap-2">
          <span>ECHUU BRANDBOOK v1.04</span>
          <span>·</span>
          <span>©2026 ECHUU NETWORK LLC</span>
        </div>

        <div className="flex items-center gap-4">
          <a href="#vrm-dressing-room" className="hover:text-[#8bffea] transition-colors">[ Dressing Room ]</a>
          <a href="#brandbook" className="hover:text-[#8bffea] transition-colors">[ Visual Lab ]</a>
          <span className="text-[#1f2a36]">|</span>
          <span className="text-white/60">CONTACT: CORY@ANNGEL.LIVE</span>
        </div>
      </footer>
    </div>
  );
}
