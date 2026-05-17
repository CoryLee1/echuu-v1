'use client';

import React, { useEffect, Suspense, lazy, useState, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { usePathname } from 'next/navigation';
import { useSceneStore } from '@/hooks/use-scene-store';
import { usePerformance } from '@/hooks/use-performance';
import { SceneManager } from '@/components/canvas/SceneManager';
import { TheatreCameraProvider } from '@/components/canvas/scenes/TheatreCamera';

/** 捕获 Canvas/WebGL 创建错误，避免白屏 */
class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  { hasError: boolean; message?: string }
> {
  state = { hasError: false, message: undefined as string | undefined };

  static getDerivedStateFromError(error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    const isWebGLError = /WebGL|creating.*context/i.test(msg);
    return { hasError: true, message: isWebGLError ? msg : undefined };
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: undefined });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/80 text-white p-4 text-center">
          <div>
            <p className="font-medium">WebGL 无法初始化</p>
            <p className="text-sm mt-2 text-gray-300">
              {this.state.message || '请尝试刷新页面，或使用 Chrome/Edge 并确保未禁用硬件加速。'}
            </p>
            <button
              onClick={this.handleRetry}
              className="mt-4 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-md text-sm transition-colors"
            >
              重试 / Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// 性能监控组件（仅开发环境，使用 lazy 加载）
const PerfComponent = process.env.NODE_ENV === 'development'
  ? lazy(() =>
      import('r3f-perf')
        .then((mod) => ({ default: mod.Perf }))
        .catch(() => ({ default: () => null }))
    )
  : null;

/**
 * 计算设备像素比（DPR）
 * 限制最大 DPR 以避免性能问题
 */
function calculateDPR(settings: { quality: 'low' | 'medium' | 'high'; resolution: number }): number {
  if (typeof window === 'undefined') return 1;
  
  const deviceDPR = window.devicePixelRatio || 1;
  const maxDPR = 1.5; // 限制最大 DPR 以避免性能问题和锯齿
  
  switch (settings.quality) {
    case 'low':
      return Math.min(deviceDPR * 0.75, 1);
    case 'high':
      return Math.min(deviceDPR, maxDPR);
    case 'medium':
    default:
      return Math.min(deviceDPR * 0.9, maxDPR);
  }
}

/**
 * Canvas 3D Provider
 * 
 * 在 layout 层级创建持久化的 Canvas，确保：
 * - WebGL 上下文在路由切换时不丢失
 * - 3D 场景始终挂载
 * - 性能配置统一管理
 * 
 * 使用固定定位覆盖整个视口，z-index 为 -1 确保在页面内容下方
 * 不使用 pointer-events-none，以支持未来的 3D 交互功能
 */
/** Overlay shown when WebGL context is lost — auto-hides on restore */
const ContextLostOverlay: React.FC = () => {
  const lost = useSceneStore((s) => s.webglContextLost);
  if (!lost) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 text-white p-4 text-center pointer-events-none">
      <div>
        <div className="animate-spin h-8 w-8 border-4 border-white/30 border-t-white rounded-full mx-auto mb-4" />
        <p className="font-medium">WebGL 上下文丢失，正在恢复…</p>
        <p className="text-sm mt-2 text-gray-300">如持续出现请刷新页面</p>
      </div>
    </div>
  );
};

export const Canvas3DProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = usePerformance();
  const setCanvasReady = useSceneStore((state) => state.setCanvasReady);
  const streamPanelOpen = useSceneStore((state) => state.streamPanelOpen);
  const pathname = usePathname();
  const [perfVisible, setPerfVisible] = useState(false);
  /** 延迟挂载 Canvas，避免在 DOM/WebGL 未就绪时创建上下文导致 "Error creating WebGL context" */
  const [canvasMounted, setCanvasMounted] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // 双 rAF 确保布局完成后再创建 WebGL，避免 Strict Mode 或 DOM 未就绪导致的上下文创建失败
    let cancelled = false;
    const raf1 = requestAnimationFrame(() => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        if (cancelled) return;
        setCanvasMounted(true);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
    };
  }, []);

  // Ctrl+P 切换性能监控面板显示
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.ctrlKey && e.key === 'p') {
      e.preventDefault();
      setPerfVisible((v) => !v);
    }
  }, []);
  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // 在隔离测试页禁用全局 Canvas，避免与页面内自建 Canvas 叠加冲突
  const isIsolatedCanvasRoute =
    pathname?.includes('/test-loading') ||
    pathname?.includes('/r3f-export-test') ||
    pathname?.includes('/splash');

  // Canvas 卸载时清理就绪状态
  useEffect(() => {
    return () => setCanvasReady(false);
  }, [setCanvasReady]);

  return (
    <>
      {/* 页面内容 - 覆盖在 Canvas 上方，但容器允许事件穿透 */}
      {children}

      {/* Context loss overlay — shows spinner while WebGL is recovering */}
      <ContextLostOverlay />

      {/* 持久化 Canvas - 固定定位，覆盖整个视口，接收鼠标事件；延迟挂载 + 错误边界避免 WebGL 创建失败白屏 */}
      {!isIsolatedCanvasRoute && canvasMounted && (
        <div
          className="fixed inset-0"
          style={{
            zIndex: 1,
            pointerEvents: 'auto',
            overscrollBehavior: 'contain',
            touchAction: 'none',
            left: streamPanelOpen ? 560 : 0,
            width: streamPanelOpen ? 'calc(100vw - 560px)' : '100vw',
            height: '100vh',
            transition: 'left 0.3s ease-in-out, width 0.3s ease-in-out',
          }}
        >
          <CanvasErrorBoundary>
          <Canvas
            frameloop="always"
            camera={{ position: [0, 1.25, 0.55], fov: 50 }}
            shadows={settings.shadows}
            gl={{
              antialias: true, // 强制启用抗锯齿以消除锯齿边缘
              alpha: false, // 不透明背景
              preserveDrawingBuffer: false, // 截图在 useFrame 中同步 toBlob（buffer swap 前数据仍在），无需保留 buffer，节省 ~24MB GPU 显存
              powerPreference: 'high-performance',
              stencil: false, // 禁用模板缓冲以提升性能
              depth: true,
              logarithmicDepthBuffer: false,
            }}
            dpr={calculateDPR(settings)}
            style={{ pointerEvents: 'auto', width: '100%', height: '100%' }}
            onCreated={(state) => {
              // Canvas WebGL 上下文创建完成后设置就绪状态
              setCanvasReady(true);
              // 确保 Canvas DOM 元素能接收鼠标事件
              const canvasElement = state.gl.domElement;
              canvasElement.style.pointerEvents = 'auto';
              canvasElement.style.touchAction = 'none'; // 防止触摸事件冲突
              
              // 调试信息
              if (process.env.NODE_ENV === 'development') {
                console.log('Canvas created:', {
                  pointerEvents: canvasElement.style.pointerEvents,
                  zIndex: window.getComputedStyle(canvasElement.parentElement!).zIndex,
                  width: canvasElement.width,
                  height: canvasElement.height
                });
              }
            }}
          >
            <TheatreCameraProvider>
            <Suspense fallback={null}>
              {/* 场景管理器 - 根据 activeScene 渲染不同场景 */}
              <SceneManager />

              {/* 性能监控（仅开发环境，默认隐藏，Ctrl+P 切换显示） */}
              {process.env.NODE_ENV === 'development' && PerfComponent && perfVisible && (
                <Suspense fallback={null}>
                  <PerfComponent position="top-left" />
                </Suspense>
              )}

              {/* 预加载所有资源 */}
              <Preload all />
            </Suspense>
            </TheatreCameraProvider>
          </Canvas>
          </CanvasErrorBoundary>
        </div>
      )}
    </>
  );
};

