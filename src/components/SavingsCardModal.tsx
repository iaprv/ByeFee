import { Download, Share2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  calculateTotals,
  CurrencyCode,
  formatDisplayDate,
  formatMoney,
  getTodayIso,
  isSubCancelled,
  Subscription,
} from '../types';
import { ModalDialog } from './ModalDialog';

interface SavingsCardModalProps {
  subscriptions: Subscription[];
  currency: CurrencyCode;
  onClose: () => void;
}

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1350;

function drawSavingsCard(
  canvas: HTMLCanvasElement,
  options: {
    savedYear: number;
    savedMonth: number;
    cancelledNames: string[];
    showAppNames: boolean;
    currency: CurrencyCode;
    logoImg?: HTMLImageElement | null;
  }
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;

  // Clean monochrome white canvas
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle geometric grid lines
  ctx.strokeStyle = 'rgba(0,0,0,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CARD_WIDTH; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CARD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= CARD_HEIGHT; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_WIDTH, y);
    ctx.stroke();
  }

  // Outer card frame
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, CARD_WIDTH - 112, CARD_HEIGHT - 112);

  // Top logo mark
  if (options.logoImg && options.logoImg.complete && options.logoImg.naturalWidth > 0) {
    const logoH = 58;
    const logoW = Math.round(
      logoH * (options.logoImg.naturalWidth / options.logoImg.naturalHeight)
    );
    ctx.drawImage(options.logoImg, 108, 114, logoW, logoH);
  } else {
    ctx.fillStyle = '#000000';
    ctx.font = '700 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('byefee', 108, 144);
  }

  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillText('SAVINGS SUMMARY', CARD_WIDTH - 108, 144);

  // Divider
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, 224);
  ctx.lineTo(CARD_WIDTH - 108, 224);
  ctx.stroke();

  // Headline
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('STOPPED PAYING (PER YEAR)', 108, 326);

  // Big real yearly savings figure
  const yearLabel = formatMoney(options.savedYear, options.currency);
  ctx.fillStyle = '#000000';
  const fontSize = yearLabel.length > 10 ? 96 : 124;
  ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.fillText(yearLabel, 108, 434);

  // Monthly equivalent
  ctx.font = '500 36px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#000000';
  ctx.fillText(
    `About ${formatMoney(options.savedMonth, options.currency)} every month`,
    108,
    536
  );

  // Count badge box
  const count = options.cancelledNames.length;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.roundRect(108, 608, 420, 68, 34);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${count} CANCELLED ${count === 1 ? 'PLAN' : 'PLANS'}`,
    318,
    643
  );

  // Breakdown area (app names hidden by default)
  ctx.textAlign = 'left';
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, 740);
  ctx.lineTo(CARD_WIDTH - 108, 740);
  ctx.stroke();

  if (!options.showAppNames) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('PRIVACY MODE', 108, 816);

    ctx.fillStyle = '#000000';
    ctx.font = '600 40px system-ui, -apple-system, sans-serif';
    ctx.fillText('App names hidden', 108, 876);

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.font = '400 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('Drawn from real cancelled entries saved in ByeFee.', 108, 932);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.font = '600 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('CANCELLED PLANS', 108, 810);

    const visible = options.cancelledNames.slice(0, 7);
    const remaining = options.cancelledNames.length - visible.length;
    ctx.fillStyle = '#000000';
    ctx.font = '600 34px system-ui, -apple-system, sans-serif';
    visible.forEach((name, idx) => {
      const safe = name.length > 32 ? `${name.slice(0, 31)}…` : name;
      ctx.fillText(`• ${safe}`, 108, 872 + idx * 52);
    });
    if (remaining > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.font = '500 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`+ ${remaining} more`, 108, 872 + visible.length * 52);
    }
  }

  // Footer
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(108, CARD_HEIGHT - 178);
  ctx.lineTo(CARD_WIDTH - 108, CARD_HEIGHT - 178);
  ctx.stroke();

  ctx.fillStyle = '#000000';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Cancel smarter, save faster.', 108, CARD_HEIGHT - 124);

  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formatDisplayDate(getTodayIso()), CARD_WIDTH - 108, CARD_HEIGHT - 124);
}

interface SavingsCardPanelProps {
  subscriptions: Subscription[];
  currency: CurrencyCode;
}

export function SavingsCardPanel({ subscriptions, currency }: SavingsCardPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showAppNames, setShowAppNames] = useState(false); // Hidden by default!
  const [statusMsg, setStatusMsg] = useState('');

  const cancelledSubs = useMemo(
    () => subscriptions.filter((s) => isSubCancelled(s)),
    [subscriptions]
  );
  const totals = useMemo(() => calculateTotals(subscriptions), [subscriptions]);
  const hasRealSavings = cancelledSubs.length > 0 && totals.saved > 0;

  useEffect(() => {
    if (!hasRealSavings || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const render = (logoImg?: HTMLImageElement | null) => {
      drawSavingsCard(canvas, {
        savedYear: totals.saved,
        savedMonth: totals.saved / 12,
        cancelledNames: cancelledSubs.map((s) => s.name),
        showAppNames,
        currency,
        logoImg,
      });
    };

    const img = new Image();
    img.decoding = 'async';
    let cancelled = false;
    img.onload = () => {
      if (!cancelled) render(img);
    };
    img.onerror = () => {
      if (!cancelled) render(null);
    };
    img.src = '/assets/byefee-logo.png';
    if (img.complete && img.naturalWidth > 0) {
      render(img);
    }

    return () => {
      cancelled = true;
    };
  }, [hasRealSavings, totals.saved, cancelledSubs, showAppNames, currency]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `byefee-savings-${getTodayIso()}.png`;
    a.click();
    setStatusMsg('Saved savings card PNG to your device.');
  };

  const handleShare = async () => {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) {
        setStatusMsg('Could not create image. Try downloading it instead.');
        return;
      }
      const file = new File([blob], `byefee-savings-${getTodayIso()}.png`, {
        type: 'image/png',
      });
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        try {
          await navigator.share({
            title: 'My ByeFee savings',
            text: `I stopped paying ${formatMoney(totals.saved, currency)}/year in subscriptions.`,
            files: [file],
          });
          setStatusMsg('Shared savings card.');
        } catch (err) {
          if ((err as { name?: string })?.name !== 'AbortError') {
            setStatusMsg('Sharing is not supported here — use Download PNG instead.');
          }
        }
      } else {
        handleDownload();
      }
    }, 'image/png');
  };

  if (!hasRealSavings) {
    return (
      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-6 space-y-2 text-[14px] leading-[1.6] text-black">
        <h3 className="font-display font-bold text-[18px] text-black">Savings card</h3>
        <p className="text-black/75">
          Saved by cancelling:{' '}
          <span className="font-mono font-semibold text-black">
            {formatMoney(0, currency)}/year
          </span>
          . Mark a subscription or free trial as cancelled to build your shareable savings card from real cancelled entries.
        </p>
      </div>
    );
  }

  return (
    <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-[18px] sm:text-[20px] text-black">
            Savings card
          </h3>
          <p className="text-[12.5px] text-black/65 mt-0.5">
            Drawn in your browser from your real cancelled plans. Nothing is uploaded.
          </p>
        </div>
        <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums">
          {formatMoney(totals.saved, currency)}/year
        </p>
      </div>

      <label className="flex items-center gap-2.5 text-[14px] text-black cursor-pointer">
        <input
          type="checkbox"
          checked={showAppNames}
          onChange={(e) => {
            setShowAppNames(e.target.checked);
            setStatusMsg('');
          }}
          className="accent-black w-4 h-4 rounded shrink-0"
        />
        <span>Show cancelled app names (hidden by default)</span>
      </label>

      <div className="overflow-hidden rounded-[16px] border border-black/15 bg-[#FFFFFF] max-w-md">
        <canvas
          ref={canvasRef}
          aria-label={`Savings card showing ${formatMoney(totals.saved, currency)} saved per year across ${cancelledSubs.length} cancelled plans${showAppNames ? '' : ', app names hidden'}`}
          className="block w-full h-auto max-h-[52vh] object-contain mx-auto"
        />
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
        <button
          type="button"
          onClick={handleDownload}
          className="liquid-glass-cta min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[13.5px] font-medium text-white cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Download PNG</span>
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[13.5px] font-medium text-black cursor-pointer"
        >
          <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Share</span>
        </button>
      </div>

      {statusMsg && (
        <p role="status" className="text-[13px] font-medium text-black">
          {statusMsg}
        </p>
      )}
    </div>
  );
}

export function SavingsCardModal({
  subscriptions,
  currency,
  onClose,
}: SavingsCardModalProps) {
  return (
    <ModalDialog title="Shareable savings card" onClose={onClose}>
      <SavingsCardPanel subscriptions={subscriptions} currency={currency} />
    </ModalDialog>
  );
}
