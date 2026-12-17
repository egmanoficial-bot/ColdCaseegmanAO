import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ColdCaseItem } from '../types/case';
import { ArrowRight, Search, X } from 'lucide-react';
import { isFreeCasePrice } from '../utils/currency';
import { analyticsService } from '../services/analyticsService';

const HERO_DETECTIVE_IMG = '/assets/aistudio/hero_detective_board.jpg';

const DETECTIVE_FIELD_NOTES = [
  'O álibi da testemunha falha por exactamente doze minutos entre as duas gravações.',
  'Há vestígios de tinta fresca junto à fechadura — alguém regressou depois da chuva.',
  'Nenhuma pegada sai pela porta da frente; a resposta está escondida nos autos.',
  'Um detalhe aparentemente banal na autópsia contradiz todo o depoimento oficial.'
];

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface DetectiveState {
  x: number;
  facing: 1 | -1;
  walkPhase: number;
  inspectTimer: number;
  hoverIntensity: number;
  clickFlash: number;
  hatTip: number;
  isHovered: boolean;
  mouseX: number;
  mouseY: number;
  hasMouse: boolean;
}

interface HeroNoirAnimatedBackdropProps {
  suggestedCases?: ColdCaseItem[];
  onSelectCase?: (caseId: string) => void;
}

function drawEvidenceMarkersOnGround(
  ctx: CanvasRenderingContext2D,
  beamOriginX: number,
  beamOriginY: number,
  beamAngle: number,
  groundY: number,
  stageLeft: number,
  stageRight: number,
  hoverIntensity: number,
  clickFlash: number
) {
  const markers = [
    { frac: 0.18, label: '01' },
    { frac: 0.5, label: '02' },
    { frac: 0.82, label: '03' }
  ];

  for (const m of markers) {
    const mx = stageLeft + (stageRight - stageLeft) * m.frac;
    const my = groundY + 3;
    const dx = mx - beamOriginX;
    const dy = my - beamOriginY;
    const angleToMarker = Math.atan2(dy, dx);
    const diff = Math.abs(Math.atan2(Math.sin(angleToMarker - beamAngle), Math.cos(angleToMarker - beamAngle)));
    const beamHit = Math.max(0, 1 - diff / 0.38);
    const reveal = Math.min(1, beamHit * (0.28 + hoverIntensity * 0.72) + clickFlash * 0.65);

    if (reveal <= 0.04) continue;

    ctx.save();
    // Marcador de prova criminal discreto no chão (triângulo/placa forense)
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.55 * reveal})`;
    ctx.fillStyle = `rgba(185, 28, 28, ${0.22 * reveal})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(mx, my, 16, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pequena placa triangular amarela de evidência
    ctx.fillStyle = `rgba(251, 191, 36, ${0.85 * reveal})`;
    ctx.beginPath();
    ctx.moveTo(mx - 6, my - 1);
    ctx.lineTo(mx + 6, my - 1);
    ctx.lineTo(mx + 3, my - 11);
    ctx.lineTo(mx - 3, my - 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(10, 10, 12, ${0.95 * reveal})`;
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(m.label, mx, my - 3);
    ctx.restore();
  }
}

function drawWalkingDetective(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  facing: 1 | -1,
  walkPhase: number,
  inspectProgress: number,
  isWalking: boolean,
  hoverIntensity: number,
  clickFlash: number,
  hatTip: number,
  targetBeamWorldAngle: number | null
) {
  ctx.save();
  ctx.translate(x, groundY);

  // Sombra e reflexo suave no pavimento molhado
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(0, 2, 2, 0, 2, 62 * scale);
  shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  shadowGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.4)');
  shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 60 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Onda subtil de inspeção ao clicar no detetive
  if (clickFlash > 0.02) {
    const ringRadius = (1 - clickFlash) * 95 * scale + 24 * scale;
    ctx.strokeStyle = `rgba(220, 38, 38, ${clickFlash * 0.72})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 2, ringRadius, ringRadius * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(251, 191, 36, ${clickFlash * 0.55})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 2, ringRadius * 0.68, ringRadius * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.scale(facing * scale, scale);

  const stride = isWalking ? Math.sin(walkPhase) : 0;
  const strideCos = isWalking ? Math.cos(walkPhase) : 1;
  const bobY = isWalking ? -Math.abs(Math.sin(walkPhase)) * 3.5 : 0;
  const leanForward = isWalking
    ? 0.055
    : 0.075 * Math.sin(inspectProgress * Math.PI) + hoverIntensity * 0.05;

  // Cálculo do ângulo da lanterna (segue o cursor no hover)
  let localBeamAngle = isWalking
    ? Math.sin(walkPhase * 0.5) * 0.06 + 0.16
    : 0.24 + Math.sin(inspectProgress * Math.PI * 2) * 0.14;

  if (targetBeamWorldAngle !== null && hoverIntensity > 0.05) {
    const mirroredAngle =
      facing === 1 ? targetBeamWorldAngle : Math.PI - targetBeamWorldAngle;
    // Clamp suave para manter a postura natural
    const clampedTarget = Math.max(-0.55, Math.min(0.68, mirroredAngle));
    localBeamAngle = localBeamAngle * (1 - hoverIntensity) + clampedTarget * hoverIntensity;
  }

  // Feixe de luz da lanterna (única fonte luminosa principal após remoção do poste)
  const beamAlphaBoost = 1 + hoverIntensity * 0.55 + clickFlash * 0.85;
  ctx.save();
  ctx.translate(22, -109 + bobY);
  ctx.rotate(localBeamAngle);
  const beamLen = 280 + hoverIntensity * 65;
  const beamGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
  beamGrad.addColorStop(0, `rgba(253, 230, 178, ${Math.min(0.58, 0.34 * beamAlphaBoost)})`);
  beamGrad.addColorStop(0.32, `rgba(251, 191, 36, ${Math.min(0.3, 0.15 * beamAlphaBoost)})`);
  beamGrad.addColorStop(0.7, `rgba(220, 38, 38, ${Math.min(0.14, 0.045 * beamAlphaBoost)})`);
  beamGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(beamLen, -62 - hoverIntensity * 14);
  ctx.lineTo(beamLen, 66 + hoverIntensity * 14);
  ctx.lineTo(0, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ponto iluminado no pavimento pelo feixe da lanterna
  const spotDist = Math.max(80, Math.min(230, 115 / Math.max(0.22, Math.sin(Math.max(0.22, localBeamAngle)))));
  const spotGrad = ctx.createRadialGradient(spotDist, 2, 2, spotDist, 2, 56 + hoverIntensity * 18);
  spotGrad.addColorStop(0, `rgba(253, 224, 150, ${0.22 + hoverIntensity * 0.18 + clickFlash * 0.2})`);
  spotGrad.addColorStop(0.55, `rgba(220, 38, 38, ${0.07 + hoverIntensity * 0.06})`);
  spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spotGrad;
  ctx.beginPath();
  ctx.ellipse(spotDist, 2, 56 + hoverIntensity * 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, bobY);
  ctx.rotate(leanForward);

  const silhouetteColor = '#07080B';
  const rimStroke =
    hoverIntensity > 0.1 || clickFlash > 0.1
      ? `rgba(251, 191, 36, ${0.26 + hoverIntensity * 0.25 + clickFlash * 0.35})`
      : 'rgba(214, 198, 175, 0.24)';

  // Perna traseira
  const backHipX = -3;
  const backHipY = -66;
  const backFootX = -stride * 22 - 4;
  const backKneeLift = isWalking ? Math.max(0, -strideCos) * 9 : 0;
  const backKneeX = (backHipX + backFootX) * 0.5 + 4;
  const backKneeY = -34 - backKneeLift;

  ctx.strokeStyle = '#050608';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(backHipX, backHipY);
  ctx.lineTo(backKneeX, backKneeY);
  ctx.lineTo(backFootX, -4 - backKneeLift * 0.35);
  ctx.stroke();

  ctx.fillStyle = '#050608';
  ctx.beginPath();
  ctx.ellipse(backFootX + 5, -2 - backKneeLift * 0.35, 9.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Perna dianteira
  const frontHipX = 3;
  const frontHipY = -66;
  const frontFootX = stride * 22 + 4;
  const frontKneeLift = isWalking ? Math.max(0, strideCos) * 9 : 0;
  const frontKneeX = (frontHipX + frontFootX) * 0.5 + 5;
  const frontKneeY = -34 - frontKneeLift;

  ctx.strokeStyle = silhouetteColor;
  ctx.lineWidth = 12.5;
  ctx.beginPath();
  ctx.moveTo(frontHipX, frontHipY);
  ctx.lineTo(frontKneeX, frontKneeY);
  ctx.lineTo(frontFootX, -4 - frontKneeLift * 0.35);
  ctx.stroke();

  ctx.fillStyle = silhouetteColor;
  ctx.beginPath();
  ctx.ellipse(frontFootX + 6, -2 - frontKneeLift * 0.35, 10, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Braço traseiro com lupa de investigação (ergue a lupa ao passar o mouse!)
  const backArmAngle = isWalking
    ? stride * 0.32 - 0.15
    : -0.25 - hoverIntensity * 0.85;
  ctx.save();
  ctx.translate(-5, -126);
  ctx.rotate(backArmAngle);
  ctx.strokeStyle = '#06070A';
  ctx.lineWidth = 9.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-4, 22);
  ctx.lineTo(7, 41);
  ctx.stroke();

  // Lupa investigativa na mão (visível especialmente quando inspeciona ou no hover)
  if (hoverIntensity > 0.08 || !isWalking) {
    const lensAlpha = Math.max(hoverIntensity, !isWalking ? 0.65 : 0);
    ctx.save();
    ctx.translate(9, 43);
    ctx.rotate(-0.45);
    // Cabo da lupa
    ctx.strokeStyle = `rgba(161, 130, 88, ${0.9 * lensAlpha})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(7, 7);
    ctx.stroke();
    // Aro da lupa
    ctx.strokeStyle = `rgba(214, 198, 175, ${0.85 * lensAlpha})`;
    ctx.fillStyle = `rgba(253, 230, 178, ${0.14 * lensAlpha})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(11, 11, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Sobretudo Trench Coat clássico noir (barra oscila com a caminhada)
  const coatBackFlare = isWalking ? -12 - Math.abs(stride) * 11 : -8;
  const coatFrontFlare = isWalking ? 8 + Math.abs(stride) * 5 : 9;

  ctx.fillStyle = silhouetteColor;
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-12, -142);
  ctx.lineTo(-16, -131);
  ctx.quadraticCurveTo(-22, -104, -22 + coatBackFlare * 0.4, -44);
  ctx.quadraticCurveTo(-4, -36, 15 + coatFrontFlare * 0.5, -43);
  ctx.quadraticCurveTo(17, -96, 14, -131);
  ctx.lineTo(9, -140);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cinto discreto do sobretudo
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.42)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-15, -96);
  ctx.lineTo(13, -95);
  ctx.stroke();

  // Braço dianteiro segurando a lanterna investigativa
  ctx.save();
  ctx.translate(7, -124);
  const armTargetAngle = isWalking
    ? -stride * 0.14
    : (localBeamAngle - 0.18) * 0.65;
  ctx.rotate(armTargetAngle);
  ctx.strokeStyle = silhouetteColor;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6, 20);
  ctx.lineTo(22, 16);
  ctx.stroke();

  // Lanterna metálica na mão
  ctx.fillStyle = '#18181B';
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(19, 11, 13, 6);
  ctx.fill();
  ctx.stroke();

  // Lente iluminada da lanterna
  ctx.fillStyle =
    hoverIntensity > 0.1 || clickFlash > 0.1
      ? 'rgba(254, 240, 138, 1)'
      : 'rgba(253, 224, 150, 0.9)';
  ctx.beginPath();
  ctx.arc(32, 14, 2.6 + clickFlash * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cabeça
  ctx.fillStyle = silhouetteColor;
  ctx.beginPath();
  ctx.arc(2, -149, 11.5, 0, Math.PI * 2);
  ctx.fill();

  // Chapéu Fedora clássico (inclina ligeiramente ao cumprimentar / clicar / passar o mouse)
  ctx.save();
  ctx.translate(2, -157 - hatTip * 4.5 - hoverIntensity * 1.5);
  ctx.rotate(0.08 + hatTip * 0.22 + hoverIntensity * 0.06);
  ctx.fillStyle = silhouetteColor;
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-10, 1);
  ctx.lineTo(-7, -12);
  ctx.quadraticCurveTo(0, -14.5, 7, -11.5);
  ctx.lineTo(10, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fita carmesim no chapéu fedora
  ctx.strokeStyle = 'rgba(185, 28, 28, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9.5, -1);
  ctx.lineTo(9.5, -1);
  ctx.stroke();

  // Aba do chapéu
  ctx.fillStyle = silhouetteColor;
  ctx.strokeStyle = rimStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(2, 1.5, 21, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

export const HeroNoirAnimatedBackdrop: React.FC<HeroNoirAnimatedBackdropProps> = ({
  suggestedCases = [],
  onSelectCase
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isHoveringDetective, setIsHoveringDetective] = useState(false);
  const [activeClueIndex, setActiveClueIndex] = useState<number | null>(null);

  const detRef = useRef<DetectiveState>({
    x: 0,
    facing: 1,
    walkPhase: 0,
    inspectTimer: 0,
    hoverIntensity: 0,
    clickFlash: 0,
    hatTip: 0,
    isHovered: false,
    mouseX: 0,
    mouseY: 0,
    hasMouse: false
  });
  const stageBoundsRef = useRef({
    stageLeft: 400,
    stageRight: 800,
    groundY: 360,
    charScale: 1
  });

  const playableCases = useMemo(() => {
    const seen = new Set<string>();
    return suggestedCases.filter((c) => {
      if (!c?.id || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [suggestedCases]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let animFrameId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const rainDrops: RainDrop[] = [];
    const dustMotes: DustMote[] = [];

    const seedParticles = () => {
      rainDrops.length = 0;
      dustMotes.length = 0;
      const dropCount = width < 640 ? 52 : 92;
      for (let i = 0; i < dropCount; i++) {
        rainDrops.push({
          x: Math.random() * (width + 140),
          y: Math.random() * height,
          len: 11 + Math.random() * 19,
          speed: 390 + Math.random() * 270,
          alpha: 0.07 + Math.random() * 0.15
        });
      }
      for (let i = 0; i < 24; i++) {
        dustMotes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 14,
          vy: -4 - Math.random() * 10,
          radius: 1 + Math.random() * 1.8,
          alpha: 0.14 + Math.random() * 0.25
        });
      }
    };

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedParticles();
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let initializedX = false;
    const inspectDuration = 1.75;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      lastTime = now;

      if (width <= 0 || height <= 0) {
        if (!prefersReducedMotion) {
          animFrameId = requestAnimationFrame(renderFrame);
        }
        return;
      }

      const isDesktop = width >= 920;
      const stageLeft = isDesktop ? width * 0.54 : width * 0.44;
      const stageRight = isDesktop ? width * 0.9 : width * 0.87;
      const groundY = height * 0.9;
      const charScale = Math.max(0.74, Math.min(1.18, height / 430));
      const clampedStageLeft = Math.min(stageLeft, stageRight - 40);

      stageBoundsRef.current = {
        stageLeft: clampedStageLeft,
        stageRight,
        groundY,
        charScale
      };

      const det = detRef.current;
      if (!initializedX) {
        det.x = (clampedStageLeft + stageRight) * 0.48;
        initializedX = true;
      }

      // Hit-test suave do cursor sobre o detetive
      if (det.hasMouse) {
        const hitHalfW = 54 * charScale;
        const hitTop = groundY - 182 * charScale;
        const hitBottom = groundY + 14 * charScale;
        const inside =
          det.mouseX >= det.x - hitHalfW &&
          det.mouseX <= det.x + hitHalfW &&
          det.mouseY >= hitTop &&
          det.mouseY <= hitBottom;

        if (inside !== det.isHovered) {
          det.isHovered = inside;
          setIsHoveringDetective(inside);
        }

        if (inside && Math.abs(det.mouseX - det.x) > 8) {
          det.facing = det.mouseX >= det.x ? 1 : -1;
        }
      } else if (det.isHovered) {
        det.isHovered = false;
        setIsHoveringDetective(false);
      }

      if (!prefersReducedMotion) {
        const hoverTarget = det.isHovered ? 1 : 0;
        det.hoverIntensity += (hoverTarget - det.hoverIntensity) * Math.min(1, dt * 8);
        det.clickFlash = Math.max(0, det.clickFlash - dt * 1.45);
        det.hatTip = Math.max(0, det.hatTip - dt * 2.2);

        if (det.isHovered) {
          // Pausa a caminhada enquanto o visitante passa o mouse sobre ele
        } else if (det.inspectTimer > 0) {
          det.inspectTimer = Math.max(0, det.inspectTimer - dt);
          if (det.inspectTimer === 0) {
            det.facing = det.facing === 1 ? -1 : 1;
          }
        } else {
          const walkSpeed = isDesktop ? 56 : 38;
          det.x += det.facing * walkSpeed * dt;
          det.walkPhase += dt * 6.2;

          if (det.facing === 1 && det.x >= stageRight) {
            det.x = stageRight;
            det.inspectTimer = inspectDuration;
          } else if (det.facing === -1 && det.x <= clampedStageLeft) {
            det.x = clampedStageLeft;
            det.inspectTimer = inspectDuration;
          }
        }
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Chão noir molhado pela chuva (sem poste grande)
      const groundGrad = ctx.createLinearGradient(0, groundY - 6, 0, height);
      groundGrad.addColorStop(0, 'rgba(18, 18, 24, 0.38)');
      groundGrad.addColorStop(0.42, 'rgba(8, 8, 11, 0.92)');
      groundGrad.addColorStop(1, 'rgba(8, 8, 11, 1)');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, groundY - 4, width, height - groundY + 4);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(width * 0.25, groundY);
      ctx.lineTo(width, groundY);
      ctx.stroke();

      // Origem do feixe da lanterna no mundo do canvas
      const beamOriginX = det.x + det.facing * 22 * charScale;
      const beamOriginY = groundY - 109 * charScale;
      const isInspecting = det.inspectTimer > 0;
      const inspectProgress = isInspecting ? 1 - det.inspectTimer / inspectDuration : 0;
      const isWalking = !det.isHovered && !isInspecting && !prefersReducedMotion;

      let targetWorldAngle: number | null = null;
      if (det.hasMouse && det.hoverIntensity > 0.02) {
        targetWorldAngle = Math.atan2(det.mouseY - beamOriginY, det.mouseX - beamOriginX);
      }

      const defaultWorldBeamAngle =
        det.facing === 1 ? 0.2 : Math.PI - 0.2;
      const approxBeamWorldAngle =
        targetWorldAngle !== null && det.hoverIntensity > 0.2
          ? targetWorldAngle
          : defaultWorldBeamAngle;

      // 2. Pequenos marcadores de prova revelados no chão pelo feixe da lanterna
      drawEvidenceMarkersOnGround(
        ctx,
        beamOriginX,
        beamOriginY,
        approxBeamWorldAngle,
        groundY,
        clampedStageLeft,
        stageRight,
        det.hoverIntensity,
        det.clickFlash
      );

      // 3. Poeira fina iluminada exclusivamente perto da lanterna do detetive
      for (const mote of dustMotes) {
        if (!prefersReducedMotion) {
          mote.x += mote.vx * dt;
          mote.y += mote.vy * dt;
          if (mote.y < -10) {
            mote.y = groundY;
            mote.x = clampedStageLeft - 40 + Math.random() * (stageRight - clampedStageLeft + 140);
          }
        }
        const distToFlashlight = Math.hypot(mote.x - beamOriginX, mote.y - beamOriginY);
        const visibility = Math.max(0, 1 - distToFlashlight / 240);
        if (visibility > 0.05) {
          ctx.fillStyle = `rgba(253, 230, 178, ${mote.alpha * visibility * (0.75 + det.hoverIntensity * 0.5)})`;
          ctx.beginPath();
          ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Detetive interativo com sobretudo, fedora, lupa e lanterna
      drawWalkingDetective(
        ctx,
        det.x,
        groundY,
        charScale,
        det.facing,
        det.walkPhase,
        inspectProgress,
        isWalking,
        det.hoverIntensity,
        det.clickFlash,
        det.hatTip,
        targetWorldAngle
      );

      // 5. Chuva fina em toda a cena (mais nítida à direita)
      ctx.lineWidth = 1;
      for (const drop of rainDrops) {
        if (!prefersReducedMotion) {
          drop.x -= drop.speed * 0.16 * dt;
          drop.y += drop.speed * dt;
          if (drop.y > height + 20) {
            drop.y = -20;
            drop.x = Math.random() * (width + 140);
          }
        }
        const rightFade = Math.min(1, Math.max(0.25, (drop.x - width * 0.15) / (width * 0.6)));
        ctx.strokeStyle = `rgba(212, 212, 216, ${drop.alpha * rightFade})`;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.16, drop.y + drop.len);
        ctx.stroke();
      }

      if (!prefersReducedMotion) {
        animFrameId = requestAnimationFrame(renderFrame);
      }
    };

    animFrameId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const det = detRef.current;
    det.mouseX = e.clientX - rect.left;
    det.mouseY = e.clientY - rect.top;
    det.hasMouse = true;
  };

  const handleMouseLeave = () => {
    const det = detRef.current;
    det.hasMouse = false;
    det.isHovered = false;
    setIsHoveringDetective(false);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const det = detRef.current;
    const { groundY, charScale } = stageBoundsRef.current;
    const hitHalfW = 58 * charScale;
    const hitTop = groundY - 186 * charScale;
    const hitBottom = groundY + 18 * charScale;

    const clickedDetective =
      clickX >= det.x - hitHalfW &&
      clickX <= det.x + hitHalfW &&
      clickY >= hitTop &&
      clickY <= hitBottom;

    if (!clickedDetective) return;

    det.clickFlash = 1;
    det.hatTip = 1;
    det.inspectTimer = 1.4;
    analyticsService.trackClick('hero_detective');

    setActiveClueIndex((prev) => {
      const total = Math.max(playableCases.length, DETECTIVE_FIELD_NOTES.length);
      if (prev === null) return 0;
      return (prev + 1) % total;
    });
  };

  const activeCase =
    activeClueIndex !== null && playableCases.length > 0
      ? playableCases[activeClueIndex % playableCases.length]
      : null;
  const activeFieldNote =
    activeClueIndex !== null
      ? DETECTIVE_FIELD_NOTES[activeClueIndex % DETECTIVE_FIELD_NOTES.length]
      : '';

  return (
    <div className="absolute inset-0 select-none overflow-hidden">
      {/* Textura fotográfica original do quadro de investigação em fundo suave */}
      <img
        src={HERO_DETECTIVE_IMG}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="w-full h-full object-cover object-right opacity-25 sm:opacity-35 pointer-events-none"
      />

      {/* Cena Noir Animada Interativa (100% autoral em Canvas 2D) */}
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleCanvasClick}
        aria-label="Investigador noir na chuva — passe o rato para iluminar pistas ou clique para abrir uma pista de caso"
        className={`absolute inset-0 w-full h-full opacity-90 sm:opacity-100 ${
          isHoveringDetective ? 'cursor-pointer' : 'cursor-default'
        }`}
      />

      {/* Gradientes cinematográficos para garantir contraste alto do título à esquerda */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C] via-[#0A0A0C]/88 lg:via-[#0A0A0C]/62 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-transparent to-[#0A0A0C]/60 pointer-events-none" />

      {/* Pista revelada ao clicar no detetive */}
      {activeClueIndex !== null && (
        <aside
          aria-label="Pista do investigador"
          className="absolute bottom-3 left-4 right-4 md:left-auto md:bottom-auto md:top-6 md:right-6 lg:right-10 xl:right-14 z-30 md:w-80 bg-[#0B0C10]/95 border border-stone-700/90 p-4 space-y-2.5 shadow-[0_18px_42px_rgba(0,0,0,0.75)] backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-400 inline-flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>Apontamento do Investigador</span>
            </span>
            <button
              type="button"
              onClick={() => setActiveClueIndex(null)}
              aria-label="Fechar apontamento"
              className="p-0.5 text-stone-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs font-mono text-stone-300 leading-relaxed italic">
            “{activeFieldNote}”
          </p>

          {activeCase && (
            <div className="pt-2 border-t border-stone-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-red-400 font-bold">{activeCase.caseNumber}</span>
                {isFreeCasePrice(activeCase.priceKz) ? (
                  <span className="text-emerald-400 font-bold uppercase">Grátis · 0 Kz</span>
                ) : (
                  <span className="text-stone-400">
                    {activeCase.priceKz.toLocaleString('pt-AO')} Kz
                  </span>
                )}
              </div>

              <div className="text-sm font-cinzel font-bold text-[#F2EFE9] leading-snug">
                {activeCase.title}
              </div>

              {onSelectCase && (
                <button
                  type="button"
                  onClick={() => {
                    analyticsService.trackClick('hero_detective_case');
                    onSelectCase(activeCase.id);
                  }}
                  className="w-full py-2 px-3 bg-red-700 hover:bg-red-600 text-white text-[11px] font-mono font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Abrir este Processo</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
