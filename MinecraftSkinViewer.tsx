import React, { useEffect, useRef, useState } from 'react';
import { SkinViewer, FunctionAnimation } from 'skinview3d';
import { DirectionalLight } from 'three';

interface MinecraftSkinViewerProps {
  username?: string;
  isUltrakill?: boolean;
  className?: string;
}

const detectSoftwareWebGL = (): boolean => {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
};

const applyPointingPose = (
  player: SkinViewer['playerObject'],
  t: number
) => {
  const breathe = Math.sin(t * 2.0);
  const pointNudge = Math.sin(t * 2.8);
  const headLook = Math.sin(t * 1.15);

  // Subtle turn toward +X (right side, toward the Disclaimer)
  player.rotation.set(0, 0.34, 0);

  // Head turned slightly right, looking toward the disclaimer
  player.skin.head.rotation.set(
    -0.05 + breathe * 0.025,
    0.26 + headLook * 0.04,
    0.04 * Math.sin(t * 1.4)
  );

  // Body subtle breath shift
  player.skin.body.rotation.set(breathe * 0.015, 0, 0);

  // Left arm (+X side) raised to point right at the Disclaimer
  player.skin.leftArm.rotation.set(
    -0.16 + breathe * 0.02,
    0.05,
    1.56 + pointNudge * 0.075
  );

  // Right arm relaxed at side
  player.skin.rightArm.rotation.set(
    0.08 - breathe * 0.025,
    0,
    -0.12 - breathe * 0.02
  );

  // Relaxed grounded stance
  player.skin.rightLeg.rotation.set(0.03, 0, -0.025);
  player.skin.leftLeg.rotation.set(-0.04, 0, 0.03);
};

export const MinecraftSkinViewer: React.FC<MinecraftSkinViewerProps> = ({
  username = 'Kitzuya',
  isUltrakill = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<SkinViewer | null>(null);
  const rimLightRef = useRef<DirectionalLight | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  const [skinUrl, setSkinUrl] = useState<string>(
    `https://crafthead.net/skin/${encodeURIComponent(username)}`
  );
  const [model, setModel] = useState<'slim' | 'default'>('slim');
  const [webglFailed, setWebglFailed] = useState(false);

  // Fetch exact UUID & model type (slim vs default) from PlayerDB
  useEffect(() => {
    const controller = new AbortController();

    const loadProfile = async () => {
      try {
        const res = await fetch(
          `https://playerdb.co/api/player/minecraft/${encodeURIComponent(username)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        const p = json?.data?.player;
        if (!p?.raw_id) return;

        let detectedModel: 'slim' | 'default' = 'default';
        const texProp = Array.isArray(p.properties)
          ? p.properties.find((prop: any) => prop?.name === 'textures')
          : null;
        if (texProp?.value) {
          try {
            const decoded = JSON.parse(atob(texProp.value));
            if (decoded?.textures?.SKIN?.metadata?.model === 'slim') {
              detectedModel = 'slim';
            }
          } catch {}
        }

        setModel(detectedModel);
        setSkinUrl(`https://crafthead.net/skin/${p.raw_id}`);
      } catch {
        // Keep default crafthead username URL fallback
      }
    };

    loadProfile();
    return () => controller.abort();
  }, [username]);

  // Initialize compact, transparent, frameless 3D viewer once
  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(88, Math.round(mount.clientWidth || 104));
    const height = Math.max(120, Math.round(mount.clientHeight || 146));

    let viewer: SkinViewer;
    try {
      const canvas = document.createElement('canvas');
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.setAttribute(
        'aria-label',
        `${username} Minecraft skin pointing at disclaimer`
      );
      mount.innerHTML = '';
      mount.appendChild(canvas);

      viewer = new SkinViewer({
        canvas,
        width,
        height,
        fov: 40,
        zoom: 0.72,
        enableControls: false,
        pixelRatio: isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
        renderPaused: isSoftwareGl,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    viewerRef.current = viewer;

    // Transparent background so the figure sits directly on the Pyro panel
    viewer.background = null;
    viewer.renderer.setClearColor(0x000000, 0);

    // Center character vertically & shift slightly left so extended arm fits cleanly
    viewer.playerObject.position.set(-2.4, 7.6, 0);

    // Hide cape completely per preference
    viewer.playerObject.backEquipment = null;
    viewer.playerObject.cape.visible = false;
    viewer.playerObject.elytra.visible = false;

    // Crisp lighting matching site mood
    viewer.globalLight.color.setHex(0xfff5f8);
    viewer.globalLight.intensity = 2.05;
    viewer.cameraLight.color.setHex(0xffffff);
    viewer.cameraLight.intensity = 0.65;

    const keyLight = new DirectionalLight(0xfff8f0, 0.8);
    keyLight.position.set(22, 34, 30);
    viewer.scene.add(keyLight);

    const rimLight = new DirectionalLight(isUltrakill ? 0xef4444 : 0xffb7c5, 1.1);
    rimLight.position.set(-24, 20, -26);
    viewer.scene.add(rimLight);
    rimLightRef.current = rimLight;

    // Fixed camera framing (dragging/orbiting disabled)
    viewer.controls.enabled = false;
    viewer.controls.enableRotate = false;
    viewer.controls.enableZoom = false;
    viewer.controls.enablePan = false;
    viewer.controls.target.set(0.8, 0.2, 0);
    viewer.camera.position.set(1.5, 4.5, 58);
    viewer.controls.update();

    viewer.autoRotate = false;

    // Custom gentle pointing animation
    const pointingAnim = new FunctionAnimation((player, progress) => {
      applyPointingPose(player, progress);
    });
    viewer.animation = pointingAnim;
    applyPointingPose(viewer.playerObject, 0.4);

    // Coalesced render helper for software WebGL
    let renderFrameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let inViewport = true;

    const afterDraw = (cb: () => void) => {
      const gl = viewer.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (viewer.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            renderFrameId = window.setTimeout(poll, 8);
          } else {
            gl.deleteSync(sync);
            renderFrameId = window.setTimeout(cb, 80);
          }
        };
        renderFrameId = window.setTimeout(poll, 8);
      } else {
        renderFrameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (viewer.disposed || !isSoftwareGl) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      renderFrameId = window.requestAnimationFrame(() => {
        if (viewer.disposed) return;
        renderDirty = false;
        viewer.controls.update();
        viewer.render();
        afterDraw(() => {
          renderBusy = false;
          if (renderDirty) requestRender();
        });
      });
    };
    requestRenderRef.current = requestRender;

    const syncPauseState = () => {
      if (viewer.disposed || isSoftwareGl) return;
      viewer.renderPaused = document.hidden || !inViewport;
    };

    const onVisibilityChange = () => syncPauseState();
    document.addEventListener('visibilitychange', onVisibilityChange);

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries.some((entry) => entry.isIntersecting);
        syncPauseState();
      },
      { threshold: 0.01 }
    );
    io.observe(mount);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || viewer.disposed) return;
      const nextW = Math.max(88, Math.round(entry.contentRect.width));
      const nextH = Math.max(120, Math.round(entry.contentRect.height));
      if (viewer.width !== nextW || viewer.height !== nextH) {
        viewer.setSize(nextW, nextH);
        if (isSoftwareGl) requestRender();
      }
    });
    ro.observe(mount);

    if (isSoftwareGl) requestRender();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      io.disconnect();
      ro.disconnect();
      window.cancelAnimationFrame(renderFrameId);
      window.clearTimeout(renderFrameId);
      requestRenderRef.current = null;
      viewer.dispose();
      viewerRef.current = null;
      rimLightRef.current = null;
    };
  }, [username]);

  // Load / update skin texture cleanly (no cape)
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    let cancelled = false;
    const load = async () => {
      try {
        await viewer.loadSkin(skinUrl, { model });
      } catch {
        try {
          await viewer.loadSkin(
            `https://mc-heads.net/skin/${encodeURIComponent(username)}`,
            { model }
          );
        } catch {
          if (!cancelled) setWebglFailed(true);
          return;
        }
      }
      if (!cancelled) {
        viewer.playerObject.backEquipment = null;
        viewer.playerObject.cape.visible = false;
        viewer.playerObject.elytra.visible = false;
        applyPointingPose(viewer.playerObject, 0.4);
        requestRenderRef.current?.();
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [skinUrl, model, username]);

  // Update rim light on theme switch
  useEffect(() => {
    if (rimLightRef.current) {
      rimLightRef.current.color.setHex(isUltrakill ? 0xef4444 : 0xffb7c5);
      requestRenderRef.current?.();
    }
  }, [isUltrakill]);

  return (
    <div className={`relative select-none pointer-events-none ${className}`}>
      {!webglFailed ? (
        <div ref={containerRef} className="w-full h-full" />
      ) : (
        <img
          src={`https://crafthead.net/body/${encodeURIComponent(username)}`}
          alt={`${username} Minecraft skin`}
          referrerPolicy="no-referrer"
          decoding="async"
          className="w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
          style={{ imageRendering: 'pixelated' }}
        />
      )}
    </div>
  );
};

export default MinecraftSkinViewer;
